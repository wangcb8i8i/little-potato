import { useCallback, useMemo, useState } from 'react';
import { PINYIN_LEVELS, type Level } from '@/learn/levels/pinyin';
import { CHAR_LEVELS, type CharLevel } from '@/learn/charLesson';
import { MATH_LEVELS, unitsOf, type MathLevel } from '@/learn/mathLesson';
import { EN_LEVELS, unitsOfEn, type EnLevel } from '@/learn/enLevels';
import { clearBook, loadBook, saveBook } from '@/learn/libraryStore';
import { dayKey, markEntered, standing, unvisitedToday, type Book } from '@/learn/progress';
import { isReviewId, reviewLevel, type ReviewBank } from '@/learn/review';
import { HomePage, type HomeStation } from '@/pages/Home/HomePage';
import { CatalogPage } from '@/pages/Catalog/CatalogPage';
import { LessonPage, type LessonLevel } from '@/pages/Lesson2/LessonPage';
import { ReadPage } from '@/pages/Read/ReadPage';
import { READINGS, anotherReading, type Reading } from '@/learn/readings';

type View = 'entry' | 'catalog' | 'lesson' | 'read';

/** 一关管的单元：拼音看音节、识字看字、算术看题号、英语看句子 */
const unitsFor = (level: LessonLevel) => {
  if (level.bank === 'char') return { pool: (level as CharLevel).chars, kind: 'char' as const };
  if (level.bank === 'math') return { pool: unitsOf(level as MathLevel), kind: 'math' as const };
  if (level.bank === 'en') return { pool: unitsOfEn(level as EnLevel), kind: 'en' as const };
  return { pool: (level as Level).pool, kind: 'syl' as const };
};

/**
 * 孩子面前是今天这一趟：拼音 · 识字 · 英语 · 算术，顺序固定。
 * 进哪一关由排程定，不让孩子在四个科目里挑——挑科目是家长在目录里做的事。
 * 拼音走完之后那一块就放下，不再出现在这一趟里。
 */
export function LibraryApp() {
  const [book, setBook] = useState<Book>(loadBook);
  const [view, setView] = useState<View>('entry');
  const [level, setLevel] = useState<LessonLevel | null>(null);
  const [reading, setReading] = useState<Reading>(() => {
    const at = Math.floor(Math.random() * READINGS.length);
    return READINGS[at] ?? READINGS[0];
  });
  const today = dayKey();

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

  /** 拼音还有没稳的关，就先走拼音；走完了，这一块不再出现在今天的路上 */
  const pinyinSolid = PINYIN_LEVELS.every(
    (level) => standing(book, level.pool, level.id, today, 'syl').state === 'solid',
  );

  /** 今天这一趟：顺序固定。到期先复习；没有到期的，才走这一科的下一关 */
  const plan = useMemo(() => {
    const pick = (bank: ReviewBank, next: LessonLevel | null) =>
      reviewLevel(bank, book, today) ?? next;
    const stops: { key: string; name: string; icon: string; level: LessonLevel | null }[] = [
      { key: 'pinyin', name: '拼音', icon: 'pinyin', level: pick('pinyin', nextPinyin) },
      { key: 'char', name: '识字', icon: 'char', level: pick('char', nextChar) },
      { key: 'en', name: '英语', icon: 'en', level: pick('en', nextEn) },
      { key: 'math', name: '算术', icon: 'math', level: pick('math', nextMath) },
    ];
    // 拼音只是认字的前置：走完就退场，剩下的三块站满一天
    return pinyinSolid ? stops.filter((stop) => stop.key !== 'pinyin') : stops;
  }, [book, nextChar, nextEn, nextMath, nextPinyin, pinyinSolid, today]);

  const stops = useMemo<HomeStation[]>(() => {
    // 今天还没做的那一站里，最靠前的一块抬起一条缝：他要看的地方只有一处
    const first = plan.findIndex((stop) => stop.level && book.enteredAt[stop.level.id] !== today);
    return plan.map((stop, i) => ({
      key: stop.key,
      name: stop.name,
      icon: stop.icon,
      next: stop.level ? stop.level.title : null,
      doneToday: stop.level ? book.enteredAt[stop.level.id] === today : true,
      resume: i === first,
    }));
  }, [book, plan, today]);

  const pickStation = useCallback(
    (key: string) => {
      const stop = plan.find((one) => one.key === key);
      if (stop?.level) enter(stop.level);
    },
    [enter, plan],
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

  if (view === 'read') {
    return (
      <ReadPage
        reading={reading}
        onExit={() => setView('entry')}
        onAnother={() => setReading((now) => anotherReading(now.id))}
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

  return (
    <HomePage
      stations={stops}
      onPick={pickStation}
      onRead={() => setView('read')}
      onParents={() => setView('catalog')}
    />
  );
}
