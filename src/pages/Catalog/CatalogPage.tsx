import { useMemo, useState } from 'react';
import { PINYIN_LEVELS, type Level } from '@/learn/levels/pinyin';
import { CHAR_LEVELS, type CharLevel } from '@/learn/charLesson';
import { MATH_LEVELS, unitsOf, type MathLevel } from '@/learn/mathLesson';
import { EN_LEVELS, unitsOfEn, type EnLevel } from '@/learn/enLesson';
import { dayKey, daysBetween, markUnit, shiftDay, standing, unitKey, type Book } from '@/learn/progress';
import { loadSessions } from '@/learn/sessionLog';
import { Bean } from '@/components/Bean';
import type { LessonLevel } from '@/pages/Lesson2/LessonPage';

const STATE_LABEL: Record<string, string> = {
  new: '未开',
  learning: '在学',
  solid: '已稳',
};

/** 一关管的单元：拼音看音节、识字看字、算术看题号 */
const unitsFor = (level: LessonLevel) => {
  if (level.bank === 'char') return { pool: (level as CharLevel).chars, kind: 'char' as const };
  if (level.bank === 'math') return { pool: unitsOf(level as MathLevel), kind: 'math' as const };
  if (level.bank === 'en') return { pool: unitsOfEn(level as EnLevel), kind: 'en' as const };
  return { pool: (level as Level).pool, kind: 'syl' as const };
};
const blockedOf = (level: LessonLevel) => ('blocked' in level ? level.blocked : undefined);

function whenText(last: string | null, today: string): string {
  if (!last) return '还没做过';
  const gap = daysBetween(last, today);
  if (gap <= 0) return '今天做过';
  if (gap === 1) return '昨天做过';
  return `${gap} 天前`;
}

type Props = {
  book: Book;
  onEnter: (level: LessonLevel) => void;
  onExit: () => void;
  onReset: () => void;
  onBook: (book: Book) => void;
};

/**
 * 目录：一行一关，家长看得到「这关是什么、做到哪、什么时候做的」。
 * 不做推荐排序——顺序就是教学的顺序；要不要跳，家长自己决定。
 */
export function CatalogPage({ book, onEnter, onExit, onReset, onBook }: Props) {
  const today = dayKey();
  const [confirmReset, setConfirmReset] = useState(false);
  const [spread, setSpread] = useState<string | null>(null);

  /** 每一关最近一趟走到哪：家长想知道的不是「总分」，是「他每回都做到一半」 */
  const lastRun = useMemo(() => {
    const map = new Map<string, { reached: number; screens: number; done: boolean }>();
    for (const row of loadSessions()) map.set(row.levelId, row);
    return map;
  }, [book]);

  /** 最近 7 天：家长真正在意的是「有没有天天来」 */
  const week = useMemo(() => {
    const limit = shiftDay(today, -6);
    const rows = loadSessions().filter((row) => row.day >= limit);
    return { days: new Set(rows.map((row) => row.day)).size, runs: rows.length };
  }, [book, today]);

  const sections = useMemo(
    () =>
      [
        { title: '拼音', levels: PINYIN_LEVELS as readonly LessonLevel[] },
        { title: '识字', levels: CHAR_LEVELS as readonly LessonLevel[] },
        { title: '算术', levels: MATH_LEVELS as unknown as readonly LessonLevel[] },
        { title: '英语', levels: EN_LEVELS as unknown as readonly LessonLevel[] },
      ].map((section) => ({
        ...section,
        rows: section.levels.map((level) => ({
          level,
          stand: standing(book, unitsFor(level).pool, level.id, today, unitsFor(level).kind),
        })),
      })),
    [book, today],
  );

  function exportBook() {
    const blob = new Blob([JSON.stringify(book)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `小土豆进度-${today}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importBook(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Book;
      if (!parsed || typeof parsed !== 'object' || !parsed.units) throw new Error('不是进度文件');
      onBook({ units: parsed.units, retry: parsed.retry ?? [], enteredAt: parsed.enteredAt ?? {}, visits: parsed.visits ?? {} });
      setConfirmReset(false);
    } catch {
      // 导入坏文件就当没发生：宁可什么都不变，也不要把半本书写进存档
    }
  }

  const total = sections.reduce((sum, section) => sum + section.rows.length, 0);
  const solid = sections.reduce(
    (sum, section) => sum + section.rows.filter((row) => row.stand.state === 'solid').length,
    0,
  );

  return (
    <div className="lib">
      <header className="lib__top">
        <Bean size={44} />
        <h1 className="lib__title">学习库</h1>
        <span className="lib__grow" />
        <button type="button" className="lib__link" onClick={onExit}>
          回到孩子的界面
        </button>
      </header>

      <p className="lib__lede">
        共 {total} 关，已经稳了 {solid} 关。每一关都能重做、能跳，顺序只是建议。
        {week.runs > 0 && `
        最近 7 天：${week.days} 天有练习，共 ${week.runs} 趟。`}
      </p>

      {sections.map((section) => (
        <section key={section.title}>
          <h2 className="lib__section">
            {section.title} · {section.rows.length} 关
          </h2>
          <ul className="lib__rows">
            {section.rows.map(({ level, stand }) => {
              const blocked = Boolean(blockedOf(level)) || unitsFor(level).pool.length === 0;
              return (
                <li key={level.id} className={blocked ? 'lib__row is-blocked' : 'lib__row'}>
                  <div className="lib__main">
                    <div className="lib__name">
                      {level.title}
                      <span className={`lib__badge is-${stand.state}`}>{STATE_LABEL[stand.state]}</span>
                    </div>
                    <p className="lib__goal">{level.goal}</p>
                    {spread === level.id && (
                  <div className="spread">
                    <p className="spread__hint">
                      家长抽查：点一下单元切换「会了 / 再练练」。做过排前面；这关一共{' '}
                        {unitsFor(level).pool.length} 个，这里列前 24 个。
                    </p>
                    <div className="spread__units">
                      {[...unitsFor(level).pool]
                        .sort((a, b) => {
                          const ra = book.units[unitKey(unitsFor(level).kind, a)];
                          const rb = book.units[unitKey(unitsFor(level).kind, b)];
                          const score = (r?: { state: string }) => (r ? (r.state === 'solid' || r.state === 'held' ? 0 : 1) : 2);
                          return score(ra) - score(rb);
                        })
                        .slice(0, 24)
                        .map((unit) => {
                        const key = unitKey(unitsFor(level).kind, unit);
                        const record = book.units[key];
                        const solid = record?.state === 'solid' || record?.state === 'held';
                        return (
                          <button
                            key={key}
                            type="button"
                            className={solid ? 'chip is-solid' : 'chip'}
                            onClick={() => onBook(markUnit(book, key, solid ? 'learning' : 'solid', today))}
                            title={record ? `上次 ${record.last}` : '还没做过'}
                          >
                            {unit}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <p className="lib__meta">
                      {blockedOf(level) ? (
                        <span className="lib__blocked">{blockedOf(level)}</span>
                      ) : (
                        <>
                          {stand.solid} / {stand.total} 个记住了 · 真做过的 {stand.seen} 个 ·{' '}
                          {whenText(stand.last, today)}
                          {stand.due > 0 && ` · 今天该复习 ${stand.due} 个`}
                          {lastRun.get(level.id) && !lastRun.get(level.id)!.done && (
                            <>
                              {' · '}上次做到第 {lastRun.get(level.id)!.reached}/{lastRun.get(level.id)!.screens} 屏
                            </>
                          )}
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="lib__link"
                    disabled={blocked}
                    onClick={() => setSpread(spread === level.id ? null : level.id)}
                  >
                    抽查
                  </button>
                  <button type="button" className="lib__go" disabled={blocked} onClick={() => onEnter(level)}>
                    {stand.state === 'new' ? '开始' : stand.state === 'solid' ? '再练一次' : '接着做'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <footer className="lib__foot">
        <span>进度只存在这台设备上，换设备时用导出/导入搬过去。</span>
        <button type="button" className="lib__link" onClick={exportBook}>
          导出
        </button>
        <label className="lib__link is-file">
          导入
          <input type="file" accept="application/json" onChange={importBook} hidden />
        </label>
        <span className="lib__grow" />
        {confirmReset ? (
          <>
            <button type="button" className="lib__link is-warn" onClick={onReset}>
              真的清空
            </button>
            <button type="button" className="lib__link" onClick={() => setConfirmReset(false)}>
              算了
            </button>
          </>
        ) : (
          <button type="button" className="lib__link" onClick={() => setConfirmReset(true)}>
            清空进度
          </button>
        )}
      </footer>
    </div>
  );
}
