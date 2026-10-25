/**
 * 学习进度：每个字/音节记一份状态，关的状态由它汇总出来。
 *
 * 两条口径（见 docs/施工图/台账.md §1）：
 *  - 推进看「隔天还认不认得出」，不看第几次课
 *  - 同一天重复做不推进状态：一天里刷三遍也不算学会
 *
 * 这里全部是纯函数，存储只在最外层收口，方便在 Node 里直接测。
 */

export type UnitState = 'learning' | 'solid' | 'held';

export type UnitRecord = {
  state: UnitState;
  /** 出过几次 */
  seen: number;
  right: number;
  wrong: number;
  /** 最近一次出现的日期（YYYY-MM-DD） */
  last: string;
  /** 下次该复习的日期；已牢之后也留着，只是间隔更长 */
  due: string;
};

export type Book = {
  units: Record<string, UnitRecord>;
  /** 待回炉：这次没弄对的知识点，下次开课第一件事就是它 */
  retry: string[];
  /** 每关最近一次进关的日期 */
  enteredAt: Record<string, string>;
};

export const EMPTY_BOOK: Book = { units: {}, retry: [], enteredAt: {} };

/** 隔多少天再见：在学 1 天、已稳 3 天、已牢 10 天 */
const NEXT_GAP: Record<UnitState, number> = { learning: 1, solid: 3, held: 10 };
/** 隔够几天才算「记住了」而不是「刚看过」 */
const PROMOTE_GAP: Record<UnitState, number> = { learning: 1, solid: 3, held: Number.POSITIVE_INFINITY };

const DAY = 86400000;

/** 本机日期，不用 UTC：孩子晚上十点做的，就算今天 */
export function dayKey(at: Date = new Date()): string {
  const y = at.getFullYear();
  const m = `${at.getMonth() + 1}`.padStart(2, '0');
  const d = `${at.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDay(day: string, days: number): string {
  return dayKey(new Date(new Date(`${day}T12:00:00`).getTime() + days * DAY));
}

export function daysBetween(from: string, to: string): number {
  const a = new Date(`${from}T12:00:00`).getTime();
  const b = new Date(`${to}T12:00:00`).getTime();
  return Math.round((b - a) / DAY);
}

export type UnitKind = 'syl' | 'char' | 'math';

export function unitKey(kind: UnitKind, id: string): string {
  return `${kind}:${id}`;
}

export function readUnit(book: Book, key: string): UnitRecord | null {
  return book.units[key] ?? null;
}

/** 这个知识点今天该不该见：没学过、到期了、或者这次错了要回炉 */
export function isDue(book: Book, key: string, today: string): boolean {
  const record = book.units[key];
  if (!record) return true;
  return record.due <= today;
}

/**
 * 记一次结果。
 * 答错一律退一档并明天再见——退档比清零温和，也不会让一个手滑毁掉三天的积累。
 */
export function recordResult(
  book: Book,
  key: string,
  correct: boolean,
  today: string = dayKey(),
): Book {
  const prev = book.units[key];
  const base: UnitRecord = prev ?? {
    state: 'learning',
    seen: 0,
    right: 0,
    wrong: 0,
    last: today,
    due: today,
  };

  // 同一天重复做：不动状态与到期日，但待回炉清单要跟着走——
  // 当天回炉做对了，就得把它从清单里拿掉，否则明天还会再被问一次
  if (prev && prev.last === today) {
    const same = correct
      ? { ...base, seen: base.seen + 1, right: base.right + 1 }
      : { ...base, seen: base.seen + 1, wrong: base.wrong + 1 };
    const retry = correct ? book.retry.filter((k) => k !== key) : [...new Set([...book.retry, key])];
    return { ...book, units: { ...book.units, [key]: same }, retry };
  }

  let next: UnitRecord;
  if (!correct) {
    const state: UnitState = base.state === 'held' ? 'solid' : 'learning';
    next = {
      ...base,
      state,
      seen: base.seen + 1,
      wrong: base.wrong + 1,
      last: today,
      due: shiftDay(today, 1),
    };
  } else if (!prev) {
    // 第一次见：只算「在学」。刚看一眼就标已稳，等于把「认得出来」当成了「记住了」
    next = { ...base, state: 'learning', seen: 1, right: 1, last: today, due: shiftDay(today, 1) };
  } else {
    const gap = daysBetween(prev.last, today);
    const promote = gap >= PROMOTE_GAP[base.state];
    const state: UnitState = promote
      ? base.state === 'learning'
        ? 'solid'
        : base.state === 'solid'
          ? 'held'
          : 'held'
      : base.state;
    next = {
      ...base,
      state,
      seen: base.seen + 1,
      right: base.right + 1,
      last: today,
      due: shiftDay(today, NEXT_GAP[state]),
    };
  }

  const retry = correct ? book.retry.filter((k) => k !== key) : [...new Set([...book.retry, key])];
  return { ...book, units: { ...book.units, [key]: next }, retry };
}

/** 家长抽查：直接把这个单元标成「会了」或「再练练」 */
export function markUnit(book: Book, key: string, state: UnitState, today: string = dayKey()): Book {
  const prev = book.units[key];
  const next: UnitRecord = {
    state,
    seen: prev?.seen ?? 0,
    right: prev?.right ?? 0,
    wrong: prev?.wrong ?? 0,
    last: today,
    due: shiftDay(today, NEXT_GAP[state]),
  };
  return {
    ...book,
    units: { ...book.units, [key]: next },
    retry: state === 'learning' ? [...new Set([...book.retry, key])] : book.retry.filter((k) => k !== key),
  };
}

export function markEntered(book: Book, levelId: string, today: string = dayKey()): Book {
  return { ...book, enteredAt: { ...book.enteredAt, [levelId]: today } };
}

/** 关的状态：池子里「已稳 + 已牢」占八成，这关就算稳了 */
export type LevelState = 'new' | 'learning' | 'solid';

export type LevelStanding = {
  state: LevelState;
  /** 池子里已稳+已牢的个数 */
  solid: number;
  /** 池子里出现过的个数 */
  seen: number;
  total: number;
  last: string | null;
  /** 今天该复习的个数 */
  due: number;
};

export function standing(
  book: Book,
  pool: readonly string[],
  levelId: string,
  today: string = dayKey(),
  kind: UnitKind = 'syl',
): LevelStanding {
  let solid = 0;
  let seen = 0;
  let due = 0;
  for (const base of pool) {
    const record = book.units[unitKey(kind, base)];
    if (!record) continue; // 没学过的不是「该复习」，是「还没开始」
    seen += 1;
    if (record.state === 'solid' || record.state === 'held') solid += 1;
    if (record.due <= today) due += 1;
  }
  const total = pool.length;
  const state: LevelState = total > 0 && solid / total >= 0.8 ? 'solid' : seen > 0 ? 'learning' : 'new';
  return { state, solid, seen, total, last: book.enteredAt[levelId] ?? null, due };
}

/** 挑今天要练的：到期的优先，其次没见过的，最后是学了一半的 */
export function pickTargets(
  book: Book,
  pool: readonly string[],
  today: string,
  count: number,
  skip: ReadonlySet<string> = new Set(),
  kind: UnitKind = 'syl',
): string[] {
  const due: string[] = [];
  const fresh: string[] = [];
  const half: string[] = [];
  for (const base of pool) {
    if (skip.has(base)) continue;
    const record = book.units[unitKey(kind, base)];
    if (!record) fresh.push(base);
    else if (record.due <= today) due.push(base);
    else half.push(base);
  }
  return [...due, ...fresh, ...half].slice(0, count);
}
