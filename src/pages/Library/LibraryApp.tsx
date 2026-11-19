import { useCallback, useEffect, useMemo, useState } from 'react';
import { PINYIN_LEVELS, type Level } from '@/learn/levels/pinyin';
import { CHAR_LEVELS, type CharLevel } from '@/learn/charLesson';
import { MATH_LEVELS, unitsOf, type MathLevel } from '@/learn/mathLesson';
import { EN_LEVELS, unitsOfEn, type EnLevel } from '@/learn/enLesson';
import { clearBook, loadBook, saveBook } from '@/learn/libraryStore';
import { settleToday } from '@/learn/gardenStore';
import { dayKey, markEntered, standing, unvisitedToday, type Book } from '@/learn/progress';
import { isReviewId, reviewLevel, type ReviewBank } from '@/learn/review';
import { HomePage, type HomeStation } from '@/pages/Home/HomePage';
import { CatalogPage } from '@/pages/Catalog/CatalogPage';
import { LessonPage, type LessonLevel } from '@/pages/Lesson2/LessonPage';

type View = 'entry' | 'catalog' | 'lesson';

/** 一关管的单元：拼音看音节、识字看字、算术看题号、英语看句子 */
const unitsFor = (level: LessonLevel) => {
  if (level.bank === 'char') return { pool: (level as CharLevel).chars, kind: 'char' as const };
  if (level.bank === 'math') return { pool: unitsOf(level as MathLevel), kind: 'math' as const };
  if (level.bank === 'en') return { pool: unitsOfEn(level as EnLevel), kind: 'en' as const };
  return { pool: (level as Level).pool, kind: 'syl' as const };
};

/**
 * 新链路：孩子面前只有两块场地（拼音 / 识字），家长从目录里挑。
 * 挂在 ?next=1 后面，旧的首页与三站一课完全不动。
 */
export function LibraryApp() {
  const [book, setBook] = useState<Book>(loadBook);
  const [view, setView] = useState<View>('entry');
  const [level, setLevel] = useState<LessonLevel | null>(null);
  const today = dayKey();

  // 一天结算一次花园。它只写账本（结算标记 / 兽 / 今天来过没），不动 Book。
  // 放这里是为了让"打开"这件事本身开始被记下来——主动打开在离线环境里只有这一个可取的信号。
  useEffect(() => {
    settleToday(book, today);
  }, [book, today]);

  const commit = useCallback((next: Book) => {
    setBook(next);
    saveBook(next);
  }, []);

  /** 每一科「下一个该做的」：没稳的、没被卡住的；今天已经进过的关排到后面，一天点第二次就换一关 */
  const nextOf = useCallback(
    (levels: readonly LessonLevel[]) => {
      const open = levels.filter((l) => !('blocked' in l && l.blocked) && unitsFor(l).pool.length > 0);
      const ordered = unvisitedToday(open, book, today);
      return ordered.find((l) => standing(book, unitsFor(l).pool, l.id, today, unitsFor(l).kind).state !== 'solid') ?? ordered[0] ?? null;
    },
    [book, today],
  );

  const nextPinyin = useMemo(() => nextOf(PINYIN_LEVELS), [nextOf]);
  const nextChar = useMemo(() => nextOf(CHAR_LEVELS), [nextOf]);
  const nextMath = useMemo(() => nextOf(MATH_LEVELS as unknown as LessonLevel[]), [nextOf]);
  const nextEn = useMemo(() => nextOf(EN_LEVELS as unknown as LessonLevel[]), [nextOf]);

  const enter = useCallback(
    (chosen: LessonLevel) => {
      // 复习课不是一关：记进 visits 会让「今天进过」与关的序号都不成立
      if (!isReviewId(chosen.id)) commit(markEntered(book, chosen.id, today));
      setLevel(chosen);
      setView('lesson');
    },
    [book, commit, today],
  );

  /** 这一科的入口：今天有到期的，先把复习做掉；没有才进新关 */
  const enterBank = useCallback(
    (bank: ReviewBank) => {
      const review = reviewLevel(bank, book, today);
      if (review) {
        enter(review);
        return;
      }
      const next =
        bank === 'pinyin' ? nextPinyin : bank === 'char' ? nextChar : bank === 'en' ? nextEn : nextMath;
      if (next) enter(next);
    },
    [book, enter, nextChar, nextEn, nextMath, nextPinyin, today],
  );

  /** 「再玩一关」要真的换一关：把当前这一关再上一遍，孩子会重又碰到同一批字 */
  const playNext = useCallback(() => {
    if (!level) return;
    const list: readonly LessonLevel[] =
      level.bank === 'char'
        ? CHAR_LEVELS
        : level.bank === 'math'
          ? (MATH_LEVELS as unknown as LessonLevel[])
          : level.bank === 'en'
            ? (EN_LEVELS as unknown as LessonLevel[])
            : PINYIN_LEVELS;
    // 复习课后接新关：到期清单刚被清过，再来一趟复习也是空的
    const next = isReviewId(level.id)
      ? nextOf(list)
      : (() => {
          const at = list.findIndex((l) => l.id === level.id);
          const after = at < 0 ? list : [...list.slice(at + 1), ...list.slice(0, at)];
          return after.find((l) => !('blocked' in l && l.blocked) && unitsFor(l).pool.length > 0) ?? null;
        })();
    if (next) enter(next);
  }, [level, enter, nextOf]);

  /** 三站各自的「今天走过没」「是不是接着上次」——首页只指路，不讲进度 */
  const stations = useMemo<HomeStation[]>(() => {
    const groups = [
      { key: 'pinyin', name: '拼音', levels: PINYIN_LEVELS as readonly LessonLevel[], next: nextPinyin },
      { key: 'char', name: '识字', levels: CHAR_LEVELS as readonly LessonLevel[], next: nextChar },
      { key: 'math', name: '算术', levels: MATH_LEVELS as unknown as readonly LessonLevel[], next: nextMath },
      { key: 'en', name: '英语', levels: EN_LEVELS as unknown as readonly LessonLevel[], next: nextEn },
    ];
    const lastAt = groups.map((g) =>
      g.levels.reduce((best, l) => {
        const day = book.enteredAt[l.id];
        return day && day > best ? day : best;
      }, ''),
    );
    const latest = lastAt.reduce((best, day, i) => (day > lastAt[best] ? i : best), 0);
    return groups.map((g, i) => ({
      key: g.key,
      name: g.name,
      // 到期的日子在顶上：这一科点进去先是复习，不是下一关
      next: reviewLevel(g.key as ReviewBank, book, today) ? '复习' : (g.next ? g.next.title : null),
      doneToday: g.levels.some((l) => book.enteredAt[l.id] === today),
      resume: lastAt[i] !== '' && i === latest && !!g.next,
    }));
  }, [book, today, nextPinyin, nextChar, nextMath, nextEn]);

  const pickStation = useCallback(
    (key: string) => {
      enterBank(key as ReviewBank);
    },
    [enterBank],
  );

  if (view === 'lesson' && level) {
    return (
      <LessonPage
        key={level.id}
        level={level}
        book={book}
        onBook={commit}
        muted={false}
        onExit={() => {
          setLevel(null);
          setView('entry');
        }}
        onNext={playNext}
      />
    );
  }

  if (view === 'catalog') {
    return (
      <CatalogPage
        book={book}
        onEnter={enter}
        onExit={() => setView('entry')}
        onBook={commit}
        onReset={() => {
          clearBook();
          setBook({ units: {}, retry: [], enteredAt: {}, visits: {} });
        }}
      />
    );
  }

  return <HomePage stations={stations} onPick={pickStation} onParents={() => setView('catalog')} />;
}
