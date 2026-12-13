import { useMemo, useState } from 'react';
import { PINYIN_LEVELS, type Level } from '@/learn/levels/pinyin';
import { CHAR_LEVELS, type CharLevel } from '@/learn/charLesson';
import { CHAR_GROUPS, charLevelName } from '@/learn/charGroups';
import { MATH_LEVELS, unitsOf, type MathLevel } from '@/learn/mathLesson';
import { EN_LEVELS, unitsOfEn, type EnLevel } from '@/learn/enLevels';
import {
  dayKey,
  daysBetween,
  markUnit,
  shiftDay,
  standing,
  unitKey,
  type Book,
  type LevelStanding,
} from '@/learn/progress';
import { loadSessions, type SessionRecord } from '@/learn/sessionLog';
import { Bean } from '@/components/Bean';
import type { LessonLevel } from '@/pages/Lesson2/LessonPage';

/** 「稳」是课里的话，家长读的是「记牢」 */
const STATE_LABEL: Record<string, string> = {
  new: '还没开',
  learning: '在学',
  solid: '记牢了',
};

/** 一关管的单元：拼音看音节、识字看字、算术看题号、英语看句子 */
const unitsFor = (level: LessonLevel) => {
  if (level.bank === 'char') return { pool: (level as CharLevel).chars, kind: 'char' as const };
  if (level.bank === 'math') return { pool: unitsOf(level as MathLevel), kind: 'math' as const };
  if (level.bank === 'en') return { pool: unitsOfEn(level as EnLevel), kind: 'en' as const };
  return { pool: (level as Level).pool, kind: 'syl' as const };
};
const blockedOf = (level: LessonLevel) => ('blocked' in level ? level.blocked : undefined);

/** 页签的顺序跟着孩子那三站走：语文（拼音 → 识字）→ 英语 → 算术。两边不许打架 */
const BANKS = [
  { key: 'pinyin', name: '拼音', levels: PINYIN_LEVELS as readonly LessonLevel[] },
  { key: 'char', name: '识字', levels: CHAR_LEVELS as readonly LessonLevel[] },
  { key: 'en', name: '英语', levels: EN_LEVELS as readonly LessonLevel[] },
  { key: 'math', name: '算术', levels: MATH_LEVELS as unknown as readonly LessonLevel[] },
] as const;

type BankKey = (typeof BANKS)[number]['key'];

/** 事实清单里点名几个：再多就不是"看一眼"了，剩下的点一下展开 */
const DUE_SHOWN = 6;

function whenText(last: string | null, today: string): string {
  if (!last) return '还没做过';
  const gap = daysBetween(last, today);
  if (gap <= 0) return '今天做过';
  if (gap === 1) return '昨天做过';
  return `${gap} 天前`;
}

type Row = {
  level: LessonLevel;
  name: string;
  stand: LevelStanding;
  blocked?: string;
  run?: SessionRecord;
};

type Props = {
  book: Book;
  onEnter: (level: LessonLevel) => void;
  onExit: () => void;
  onReset: () => void;
  onBook: (book: Book) => void;
};

/**
 * 目录：一次只摆一科，识字先摆组、点开才是关。
 *
 * 首屏只给事实——哪天做过、哪几关到期、哪关做到一半——不给「今天该做这关」这种结论：
 * 顺序是教学的顺序，要不要跳是家长自己决定的事。
 */
export function CatalogPage({ book, onEnter, onExit, onReset, onBook }: Props) {
  const today = dayKey();
  const [confirmReset, setConfirmReset] = useState(false);
  const [spread, setSpread] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [allDue, setAllDue] = useState(false);
  const [bankKey, setBankKey] = useState<BankKey>('pinyin');

  /** 每一关最近一趟走到哪：家长想知道的不是「总分」，是「他每回都做到一半」 */
  const lastRun = useMemo(() => {
    const map = new Map<string, SessionRecord>();
    for (const row of loadSessions()) map.set(row.levelId, row);
    return map;
  }, [book]);

  /** 最近 7 天：家长真正在意的是「有没有天天来」 */
  const week = useMemo(() => {
    const limit = shiftDay(today, -6);
    const rows = loadSessions().filter((row) => row.day >= limit);
    return { days: new Set(rows.map((row) => row.day)).size, runs: rows.length };
  }, [book, today]);

  const banks = useMemo(
    () =>
      BANKS.map((bank) => ({
        ...bank,
        rows: bank.levels.map(
          (level): Row => ({
            level,
            name: bank.key === 'char' ? charLevelName(level as CharLevel) : level.title,
            stand: standing(book, unitsFor(level).pool, level.id, today, unitsFor(level).kind),
            blocked: blockedOf(level),
            run: lastRun.get(level.id),
          }),
        ),
      })),
    [book, today, lastRun],
  );

  /**
   * 今天这一趟的三站：与孩子首页那三块牌子是同一份排程。
   * 它不替家长决定顺序，只是把「今天该走哪三关」摆出来——不摆，他就得自己在 95 行里找。
   */
  const todayTrip = useMemo(() => {
    const rowsOf = (key: string) => banks.find((bank) => bank.key === key)?.rows ?? [];
    const open = (rows: Row[]) => rows.filter((row) => !row.blocked);
    const pinyinRows = open(rowsOf('pinyin'));
    const charRows = open(rowsOf('char'));
    const pinyinSolid = pinyinRows.length > 0 && pinyinRows.every((row) => row.stand.state === 'solid');
    const pick = (rows: Row[]) =>
      rows.find((row) => row.stand.due > 0) ?? rows.find((row) => row.stand.state !== 'solid') ?? rows[0];
    // 与孩子首页那四块牌子同一份排程：拼音走完之后退场，其余三块站满一天
    const stops = [
      { key: 'pinyin', name: '拼音', row: pick(pinyinRows) },
      { key: 'char', name: '识字', row: pick(charRows) },
      { key: 'en', name: '英语', row: pick(open(rowsOf('en'))) },
      { key: 'math', name: '算术', row: pick(open(rowsOf('math'))) },
    ];
    return (pinyinSolid ? stops.filter((stop) => stop.key !== 'pinyin') : stops).filter((stop) =>
      Boolean(stop.row),
    );
  }, [banks]);

  const groups = useMemo(() => {
    const rows = banks.find((bank) => bank.key === 'char')?.rows ?? [];
    const byId = new Map(rows.map((row) => [row.level.id, row]));
    return CHAR_GROUPS.map((group) => {
      const list = group.levels.map((level) => byId.get(level.id)).filter((row): row is Row => Boolean(row));
      return {
        name: group.name,
        rows: list,
        chars: list.reduce((sum, row) => sum + row.stand.total, 0),
        solid: list.filter((row) => row.stand.state === 'solid').length,
      };
    });
  }, [banks]);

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

  const active = banks.find((bank) => bank.key === bankKey) ?? banks[0];
  const total = banks.reduce((sum, bank) => sum + bank.rows.length, 0);
  const solid = banks.reduce(
    (sum, bank) => sum + bank.rows.filter((row) => row.stand.state === 'solid').length,
    0,
  );

  /** 到期与半途都按关点名：家长要的是「哪几关」，不是「几个」 */
  const dueRows = active.rows.filter((row) => row.stand.due > 0);
  const halfRows = active.rows.filter((row) => row.run && !row.run.done && row.stand.due === 0);

  /** 一行只说这个人真能看的：没碰过的关，三个数字说同一件事 */
  const metaOf = (row: Row) => {
    const parts = [`记牢 ${row.stand.solid}/${row.stand.total} 个`];
    if (row.stand.seen === 0) {
      parts.push('还没做过');
    } else {
      parts.push(`真做过 ${row.stand.seen} 个`);
      if (row.stand.last) parts.push(whenText(row.stand.last, today));
    }
    if (row.stand.due > 0) parts.push(`今天该复习 ${row.stand.due} 个`);
    if (row.run && !row.run.done) parts.push(`上次做了 ${row.run.judged}/${row.run.planned} 道题`);
    return parts.join(' · ');
  };

  const spreadOf = (row: Row) => {
    const { pool, kind } = unitsFor(row.level);
    const score = (unit: string) => {
      const record = book.units[unitKey(kind, unit)];
      if (!record) return 2;
      return record.state === 'solid' || record.state === 'held' ? 0 : 1;
    };
    const list = [...pool].sort((a, b) => score(a) - score(b)).slice(0, 24);
    return (
      <div className="spread">
        <p className="spread__hint">
          点一下切换 <b>会了</b> / <b>再练练</b>
        </p>
        <div className="spread__units">
          {list.map((unit) => {
            const key = unitKey(kind, unit);
            const record = book.units[key];
            const solidUnit = record?.state === 'solid' || record?.state === 'held';
            return (
              <button
                key={key}
                type="button"
                className={solidUnit ? 'chip is-solid' : 'chip'}
                onClick={() => onBook(markUnit(book, key, solidUnit ? 'learning' : 'solid', today))}
                title={record ? `上次 ${record.last}` : '还没做过'}
              >
                {unit}
              </button>
            );
          })}
        </div>
        <p className="spread__count">
          这一关 {pool.length} 个单元，这里列 {list.length} 个
        </p>
      </div>
    );
  };

  /** withGoal=false：这一关的目标句与组头那句相同，就没有第二遍 */
  const renderRow = (row: Row, withGoal = true) => (
    <li key={row.level.id} className={row.blocked ? 'lib__row is-blocked' : 'lib__row'}>
      <div className="lib__main">
        <div className="lib__name">
          {/* 关名自己就是那个开关：一行一个动作，展开的三角是形状不是字 */}
          <button
            type="button"
            className="lib__fold"
            aria-expanded={spread === row.level.id}
            disabled={Boolean(row.blocked)}
            onClick={() => setSpread(spread === row.level.id ? null : row.level.id)}
          >
            {row.name}
            <span className="lib__caret" aria-hidden />
          </button>
          <span className="lib__state" data-state={row.stand.state}>
            {STATE_LABEL[row.stand.state]}
          </span>
        </div>
        {withGoal && <p className="lib__goal">{row.level.goal}</p>}
        <p className="lib__meta">{row.blocked ? row.blocked : metaOf(row)}</p>
        {spread === row.level.id && spreadOf(row)}
      </div>
      <button
        type="button"
        className="lib__go"
        disabled={Boolean(row.blocked)}
        onClick={() => onEnter(row.level)}
      >
        {row.stand.state === 'new' ? '开始' : row.stand.state === 'solid' ? '再练一次' : '接着做'}
      </button>
    </li>
  );

  const renderGroup = (group: { name: string; rows: Row[]; chars: number; solid: number }) => (
    <li key={group.name} className="lib__group">
      <button
        type="button"
        data-new={group.rows.every((row) => row.stand.state === 'new') ? 'true' : undefined}
        className="lib__group-btn"
        onClick={() => {
          setOpenGroup(group.name);
          setSpread(null);
        }}
      >
        <span className="lib__group-name">{group.name}</span>
        <span className="lib__group-meta">
          {group.rows.length} 关 · {group.chars} 字
          {group.solid > 0 ? ` · 记牢 ${group.solid} 关` : ' · 还没开'}
        </span>
      </button>
    </li>
  );

  const openGroupInfo = openGroup ? groups.find((group) => group.name === openGroup) : undefined;
  /** 组头已经把那句目标说过了，组内关行不再重复同一句 */
  const openGroupGoal = openGroupInfo?.rows[0]?.level.goal ?? '';

  const dueList = allDue ? dueRows : dueRows.slice(0, DUE_SHOWN);

  return (
    <div className="lib">
      <header className="lib__top">
        <Bean size={40} />
        <h1 className="lib__title">学习库</h1>
        <span className="lib__grow" />
        <button type="button" className="lib__link" onClick={onExit}>
          回到孩子的界面
        </button>
      </header>

      <div className="lib__facts">
        {/* 家长只问两件事：这些天来没来、一共记牢了多少。数字放前面，不包在句子里 */}
        <p className="lib__fact">
          这七天来了 <b>{week.days}</b> 天、<b>{week.runs}</b> 趟 · 记牢了{' '}
          <b>
            {solid}/{total}
          </b>{' '}
          关
        </p>

        {todayTrip.length > 0 && (
          <ul className="lib__due">
            <li className="lib__due-label">今天这一趟：</li>
            {todayTrip.map((stop) => {
              const done = book.enteredAt[stop.row.level.id] === today;
              return (
                <li key={stop.key}>
                  <button
                    type="button"
                    className="lib__due-item"
                    onClick={() => onEnter(stop.row.level)}
                    data-done={done ? 'true' : undefined}
                  >
                    {stop.name} · {stop.row.name}
                    {done ? ' · 今天做过了' : ''}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {dueRows.length > 0 && (
          <ul className="lib__due">
            <li className="lib__due-label">今天该复习 {dueRows.length} 关：</li>
            {dueList.map((row) => (
              <li key={row.level.id}>
                <button type="button" className="lib__due-item" onClick={() => onEnter(row.level)}>
                  {row.name}（{row.stand.due} 个）
                </button>
              </li>
            ))}
            {dueRows.length > DUE_SHOWN && (
              <li>
                <button type="button" className="lib__more" onClick={() => setAllDue(!allDue)}>
                  {allDue ? '收起' : `还有 ${dueRows.length - DUE_SHOWN} 关`}
                </button>
              </li>
            )}
          </ul>
        )}

        {halfRows.length > 0 && (
          <ul className="lib__due">
            <li className="lib__due-label">做到一半 {halfRows.length} 关：</li>
            {halfRows.map((row) => (
              <li key={row.level.id}>
                <button type="button" className="lib__due-item" onClick={() => onEnter(row.level)}>
                  {row.name} · 上次做了 {row.run!.judged}/{row.run!.planned} 道题
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <nav className="lib__tabs">
        {banks.map((bank) => (
          <button
            key={bank.key}
            type="button"
            className={bank.key === active.key ? 'lib__tab is-on' : 'lib__tab'}
            onClick={() => {
              setBankKey(bank.key);
              setOpenGroup(null);
              setSpread(null);
              setAllDue(false);
            }}
          >
            {bank.name}
            <span className="lib__tab-n">{bank.rows.length}</span>
          </button>
        ))}
      </nav>

      {active.key === 'char' && openGroupInfo ? (
        <section className="lib__drill">
          <div className="lib__drill-top">
            <button
              type="button"
              className="lib__link"
              onClick={() => {
                setOpenGroup(null);
                setSpread(null);
              }}
            >
              ‹ 全部 {groups.length} 组
            </button>
            <span className="lib__drill-name">{openGroupInfo.name}</span>
            <span className="lib__drill-meta">{openGroupInfo.rows.length} 关</span>
          </div>
          <p className="lib__goal">{openGroupGoal}</p>
          <ul className="lib__rows">
            {openGroupInfo.rows.map((row) => renderRow(row, row.level.goal !== openGroupGoal))}
          </ul>
        </section>
      ) : active.key === 'char' ? (
        <ul className="lib__groups">{groups.map(renderGroup)}</ul>
      ) : (
        <ul className="lib__rows">{active.rows.map((row) => renderRow(row))}</ul>
      )}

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
