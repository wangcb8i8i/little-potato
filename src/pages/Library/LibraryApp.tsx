import { useCallback, useMemo, useState } from 'react';
import { PINYIN_LEVELS, type Level } from '@/learn/levels/pinyin';
import { CHAR_LEVELS, type CharLevel } from '@/learn/charLesson';
import { MATH_LEVELS, unitsOf, type MathLevel } from '@/learn/mathLesson';
import { clearBook, loadBook, saveBook } from '@/learn/libraryStore';
import { dayKey, markEntered, standing, type Book } from '@/learn/progress';
import { Bean } from '@/components/Bean';
import { CatalogPage } from '@/pages/Catalog/CatalogPage';
import { LessonPage, type LessonLevel } from '@/pages/Lesson2/LessonPage';

type View = 'entry' | 'catalog' | 'lesson';

/** 一关管的单元：拼音看音节、识字看字、算术看题号 */
const unitsFor = (level: LessonLevel) => {
  if (level.bank === 'char') return { pool: (level as CharLevel).chars, kind: 'char' as const };
  if (level.bank === 'math') return { pool: unitsOf(level as MathLevel), kind: 'math' as const };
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

  const commit = useCallback((next: Book) => {
    setBook(next);
    saveBook(next);
  }, []);

  /** 每一科「下一个该做的」：没稳的、没被卡住的第一关 */
  const nextOf = useCallback(
    (levels: readonly LessonLevel[]) => {
      const open = levels.filter((l) => !('blocked' in l && l.blocked) && unitsFor(l).pool.length > 0);
      return open.find((l) => standing(book, unitsFor(l).pool, l.id, today, unitsFor(l).kind).state !== 'solid') ?? open[0] ?? null;
    },
    [book, today],
  );

  const nextPinyin = useMemo(() => nextOf(PINYIN_LEVELS), [nextOf]);
  const nextChar = useMemo(() => nextOf(CHAR_LEVELS), [nextOf]);
  const nextMath = useMemo(() => nextOf(MATH_LEVELS as unknown as LessonLevel[]), [nextOf]);

  const enter = useCallback(
    (chosen: LessonLevel) => {
      commit(markEntered(book, chosen.id, today));
      setLevel(chosen);
      setView('lesson');
    },
    [book, commit, today],
  );

  if (view === 'lesson' && level) {
    return (
      <LessonPage
        level={level}
        book={book}
        onBook={commit}
        voiceUri={null}
        muted={false}
        onExit={() => {
          setLevel(null);
          setView('entry');
        }}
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
          setBook({ units: {}, retry: [], enteredAt: {} });
        }}
      />
    );
  }

  return (
    <div className="play lesson2">
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
        <div className="play__cloud play__cloud--a" />
        <div className="play__cloud play__cloud--b" />
      </div>
      <div className="finish">
        <Bean size={116} />
        <h1 className="finish__title">小豆在这儿</h1>
        <div className="station-row">
          <button type="button" className="station-btn" disabled={!nextPinyin} onClick={() => nextPinyin && enter(nextPinyin)}>
            拼音
            <small>{nextPinyin ? nextPinyin.title : '都稳了'}</small>
          </button>
          <button type="button" className="station-btn" disabled={!nextChar} onClick={() => nextChar && enter(nextChar)}>
            识字
            <small>{nextChar ? nextChar.title : '都稳了'}</small>
          </button>
          <button type="button" className="station-btn" disabled={!nextMath} onClick={() => nextMath && enter(nextMath)}>
            算术
            <small>{nextMath ? nextMath.title : '都稳了'}</small>
          </button>
        </div>
        <button type="button" className="lib__link" onClick={() => setView('catalog')}>
          家长看目录
        </button>
      </div>
    </div>
  );
}
