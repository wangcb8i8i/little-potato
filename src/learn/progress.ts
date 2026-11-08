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
  /** 每关进过几遍：第 2 遍起不再摆演示卡 */
  visits: Record<string, number>;
};

export const EMPTY_BOOK: Book = { units: {}, retry: [], enteredAt: {}, visits: {} };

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

export type UnitKind = 'syl' | 'char' | 'math' | 'en';

export function unitKey(kind: UnitKind, id: string): string {
  return `${kind}:${id}`;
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

/**
 * 今天到期的单元（跨关），键形如 char:天。到期早的排前面。
 *
 * 到期日与状态是一起存的，但「该不该再见」只能看日期：一关做到 solid 就不再打开的话，
 * 1/3/10 天的间隔永远等不到下一次见面。跨关收集就是为了把这件事接回去。
 */
export function dueUnitsOf(book: Book, kind: UnitKind, today: string): string[] {
  const rows: { id: string; due: string }[] = [];
  for (const [key, record] of Object.entries(book.units)) {
    const [k, id] = key.split(':');
    if (k !== kind || record.due > today) continue;
    rows.push({ id, due: record.due });
  }
  return rows
    .sort((a, b) => (a.due === b.due ? a.id.localeCompare(b.id) : a.due < b.due ? -1 : 1))
    .map((row) => row.id);
}

/**
 * 明天还会再见到的几块——只取这一科。
 *
 * 全书是一本书，四科共用：不过滤就会在英语课的收尾屏上写「明天还会见到：人、我、一」，
 * 那是识字课的字，跟这一趟没有关系。收尾那句话说的是「这一科明天还见」，
 * 不是「这本书明天还有事」。
 */
export function dueSoonOf(book: Book, kind: UnitKind, today: string, limit = 3): string[] {
  const head = `${kind}:`;
  return Object.entries(book.units)
    .filter(([key, record]) => key.startsWith(head) && record.due <= shiftDay(today, 1))
    .map(([key]) => key.slice(head.length))
    .slice(0, limit);
}

/**
 * 待回炉里属于这一关的单元。这些是上次没弄对的，开课第一件事就重见。
 *
 * @param pool 这一关管的单元；不在里面的（别的关的错题）不在这里接
 */
export function retryOf(book: Book, pool: readonly string[], kind: UnitKind): string[] {
  const inPool = new Set(pool);
  return book.retry
    .filter((key) => key.startsWith(`${kind}:`))
    .map((key) => key.slice(kind.length + 1))
    .filter((id) => inPool.has(id));
}

/**
 * 一趟课的首尾：从已稳的单元里各取一个。开头有一次能做的，结尾落在做对上。
 *
 * 与 `pickTargets` 刻意不相交：这两段不参与「到期优先」的排序，只负责定调。
 * 待回炉的那趟不放热手——昨天的错题就是今天的开场，没必要再垫一道。
 */
export function arcFrame(
  book: Book,
  pool: readonly string[],
  today: string,
  kind: UnitKind,
  warm = true,
  rand?: () => number,
): { head: string[]; tail: string[] } {
  const steady = pool.filter((unit) => {
    const record = book.units[unitKey(kind, unit)];
    // 到期的不算：它们归 pickTargets，也不该拿来当热手（那是考，不是热身）
    return record && (record.state === 'solid' || record.state === 'held') && record.due > today;
  });
  if (steady.length < 2) return { head: [], tail: [] };
  if (rand) shuffleIn(steady, rand);
  return warm ? { head: steady.slice(0, 1), tail: steady.slice(1, 2) } : { head: [], tail: steady.slice(0, 1) };
}

/**
 * 这一趟该讲哪几个：要考的里面还没稳的，按「见过几次」升序，最多 count 个。
 *
 * 只讲前 4 个字，等于其余的字永远没人讲——689 个字里 401 个从未被讲过，
 * 只能靠反复考、直到凑对。
 *
 * 但「按见过次数」在一关的字全一样多时不办事（每次都练一遍就永远并列），
 * 所以先把字按稳定顺序排好、按日期轮转 `count` 位，再按见过次数稳定排——
 * 并列的那批会按天轮着上台，一关的字才真能讲完。
 */
export function teachTargets(
  book: Book,
  targets: readonly string[],
  kind: UnitKind,
  today: string,
  count = 4,
): string[] {
  const rows = targets
    .map((unit) => ({ unit, record: book.units[unitKey(kind, unit)] }))
    .filter(({ record }) => !record || (record.state !== 'solid' && record.state !== 'held'));
  if (!rows.length) return [];

  const base = [...rows].sort((a, b) => a.unit.localeCompare(b.unit));
  const shift = ((Math.floor(new Date(`${today}T12:00:00`).getTime() / DAY) * count) % base.length + base.length) % base.length;
  const rotated = [...base.slice(shift), ...base.slice(0, shift)];

  return rotated
    .sort((a, b) => (a.record?.seen ?? 0) - (b.record?.seen ?? 0))
    .slice(0, count)
    .map(({ unit }) => unit);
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
  return {
    ...book,
    enteredAt: { ...book.enteredAt, [levelId]: today },
    visits: { ...book.visits, [levelId]: (book.visits?.[levelId] ?? 0) + 1 },
  };
}

/** 这是第几遍进这一关（1 = 第一次） */
export function visitNo(book: Book, levelId: string): number {
  return book.visits?.[levelId] ?? 0;
}

/**
 * 今天已经进过的关排到后面：同一科一天里点第二次，不该又回到同一关。
 * 组内保持原有顺序（难度递进），只把「今天进过」这一组整体后移。
 */
export function unvisitedToday<T extends { id: string }>(levels: readonly T[], book: Book, today: string): T[] {
  const rest = levels.filter((l) => book.enteredAt[l.id] !== today);
  const seen = levels.filter((l) => book.enteredAt[l.id] === today);
  return [...rest, ...seen];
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

/** 挑今天要练的：到期的优先，其次没见过的，最后是学了一半的。
 *  给了 `rand` 就在每一层内部先洗牌：同一关重做换一批知识点，但仍然到期优先。 */
export function pickTargets(
  book: Book,
  pool: readonly string[],
  today: string,
  count: number,
  skip: ReadonlySet<string> = new Set(),
  kind: UnitKind = 'syl',
  rand?: () => number,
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
  const buckets = [due, fresh, half];
  if (rand) for (const bucket of buckets) shuffleIn(bucket, rand);
  return [...due, ...fresh, ...half].slice(0, count);
}

/** 原地洗牌：Fisher-Yates，同一个随机流跑两次结果一致 */
function shuffleIn(list: string[], rand: () => number): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}
