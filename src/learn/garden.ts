/**
 * 花园：从 `Book` 派生出来的一张图，不另立账本。
 *
 * 一条硬约束：**一片叶 = 一个单元**。所以「一株 = 一关」而不是「一株 = 一组」——
 * 识字一组有 5 关、50 个字，画不在一株上；要和单元一一对应，株就必须落在一关上。
 *
 * 第二个硬约束：**结算只由本机日期推动，而本机日期会错**。
 * 所以这里有三道防误伤：
 *  ① 日期回拨视为同一天（账本里的 lastSettled 只增不减）
 *  ② 缺席天数一次最多推进一天（时钟前跳 3 天，花园只蔫一档）
 *  ③ 兽一旦得到就不消失（成就的存量不可回收）
 */
import {
  dayKey,
  daysBetween,
  standing,
  unitKey,
  type Book,
  type UnitKind,
} from './progress.ts';
import { PINYIN_LEVELS } from './levels/pinyin.ts';
import { CHAR_LEVELS } from './charLesson.ts';
import { CHAR_GROUPS } from './charGroups.ts';
import { MATH_LEVELS, unitsOf } from './mathLesson.ts';
import { EN_LEVELS, unitsOfEn } from './enLesson.ts';

export type Bank = 'pinyin' | 'char' | 'math' | 'en';

/** 叶的五种状态。`empty` 是「还没种」，不是「死了」——这两种必须分家 */
export type LeafTint = 'empty' | 'new' | 'deep' | 'dry' | 'dead';

export type PlantUnit = { key: string; tint: LeafTint };

export type Plant = {
  levelId: string;
  bank: Bank;
  /** 识字是偏旁组名；其余科用科名。图上按它聚成丛 */
  group: string;
  name: string;
  units: PlantUnit[];
  /** 已稳 + 已牢 的比例 */
  steady: number;
  /** 一关跨过八成已稳 */
  formed: boolean;
  count: { empty: number; new: number; deep: number; dry: number; dead: number };
};

/** 花园的浮动账本：只存推导不出来的东西 */
export type Ledger = {
  /** 单调日期。只增不减：回拨视为同一天 */
  lastSettled: string;
  /** 缺席天数。一次最多推进一天，见文件头 ② */
  awayDays: number;
  /** 一旦得到就永久 */
  animals: string[];
  /** 取数：每天是否来过、是否真的进了关 */
  opens: { day: string; entered: boolean }[];
};

export const EMPTY_LEDGER: Ledger = {
  lastSettled: '',
  awayDays: 0,
  animals: [],
  opens: [],
};

/** 每条记录保留多少天 */
const KEEP_OPENS = 60;

const UNITS: Record<Bank, (level: any) => readonly string[]> = {
  pinyin: (l) => l.pool,
  char: (l) => l.chars,
  math: (l) => unitsOf(l),
  en: (l) => unitsOfEn(l),
};

const KIND: Record<Bank, UnitKind> = { pinyin: 'syl', char: 'char', math: 'math', en: 'en' };

/** 隔多少天算「该复习了却一直没复习」——到了才发黄，不是一到 due 就黄 */
const DRY_GRACE_DAYS = 3;

type LevelRef = { level: any; bank: Bank; name: string; group: string };

function levelsOf(): LevelRef[] {
  const groupOf = new Map<string, string>();
  for (const g of CHAR_GROUPS) for (const l of g.levels) groupOf.set(l.id, g.name);

  return [
    ...PINYIN_LEVELS.map((level) => ({ level, bank: 'pinyin' as Bank, name: level.title, group: '拼音' })),
    ...CHAR_LEVELS.map((level) => ({
      level,
      bank: 'char' as Bank,
      name: level.title,
      group: groupOf.get(level.id) ?? '识字',
    })),
    ...MATH_LEVELS.map((level) => ({ level, bank: 'math' as Bank, name: level.title, group: '算术' })),
    ...EN_LEVELS.map((level) => ({ level, bank: 'en' as Bank, name: level.title, group: '英语' })),
  ];
}

/** 一株的全部叶子。这里就是「一片叶 = 一个单元」唯一实现的地方 */
export function plantOf(ref: LevelRef, book: Book, today: string): Plant {
  const kind = KIND[ref.bank];
  const pool = UNITS[ref.bank](ref.level);
  const count = { empty: 0, new: 0, deep: 0, dry: 0, dead: 0 };

  const units = pool.map((id) => {
    const key = unitKey(kind, id);
    const record = book.units[key];
    let tint: LeafTint;
    if (!record) {
      tint = 'empty';
    } else if (record.state === 'solid' || record.state === 'held') {
      // 到期还没到「逾期 3 天」，就还没黄——只是该复习了
      tint = daysBetween(record.due, today) >= DRY_GRACE_DAYS ? 'dry' : 'deep';
    } else {
      // 在学：今天答对过 = 今晚新长的浅叶；更早 = 那次没被隔天确认，蔫了
      tint = record.last === today ? 'new' : 'dead';
    }
    count[tint] += 1;
    return { key, tint };
  });

  const stand = standing(book, pool, ref.level.id, today, kind);
  return {
    levelId: ref.level.id,
    bank: ref.bank,
    group: ref.group,
    name: ref.name,
    units,
    steady: pool.length ? stand.solid / pool.length : 0,
    formed: stand.state === 'solid',
    count,
  };
}

/** 全部株。95 关 = 95 株：株的粒度必须和叶对齐 */
export function plantsOf(book: Book, today: string): Plant[] {
  return levelsOf().map((ref) => plantOf(ref, book, today));
}

/**
 * 连着来了几天：从 today 往回数 `enteredAt` 里连续的日期。
 * 今天还没进关就从昨天开始数，不把「今天还没做」算成断档。
 */
export function streakOf(book: Book, today: string): number {
  const days = new Set(Object.values(book.enteredAt));
  let cursor = days.has(today) ? today : shiftBack(today, 1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = shiftBack(cursor, 1);
  }
  return n;
}

function shiftBack(day: string, n: number): string {
  return dayKey(new Date(new Date(`${day}T12:00:00`).getTime() - n * 86400000));
}

/** 上一次真的进关是哪天；一次都没进过就是 null */
export function lastEntered(book: Book): string | null {
  const days = Object.values(book.enteredAt);
  return days.length ? days.reduce((a, b) => (a > b ? a : b)) : null;
}

/** 兽：一旦得到就永久。所以判据只看「够不够得着」，从不撤销 */
export function animalsOf(book: Book, today: string, earned: readonly string[]): string[] {
  const got = new Set(earned);
  if (streakOf(book, today) >= 7) got.add('snail');

  const banks: Bank[] = ['pinyin', 'char', 'math', 'en'];
  for (const bank of banks) {
    const refs = levelsOf().filter((r) => r.bank === bank);
    const all = refs.every((r) => {
      const pool = UNITS[bank](r.level);
      return pool.length > 0 && standing(book, pool, r.level.id, today, KIND[bank]).state === 'solid';
    });
    if (all) got.add(bank);
  }
  return [...got];
}

/** 姿态只由「缺席天数」决定，而缺席天数由账本推进（一次最多一天） */
export type Pose = 'ok' | 'dry' | 'wilt' | 'shed' | 'bare';

export function poseOf(awayDays: number): Pose {
  if (awayDays >= 14) return 'bare';
  if (awayDays >= 8) return 'shed';
  if (awayDays >= 4) return 'wilt';
  if (awayDays >= 3) return 'dry';
  return 'ok';
}

/**
 * 一天结算一次。三条防误伤都在这里：
 *  - 日期回拨（today < lastSettled）→ 原样返回，什么都不发生
 *  - 同一天再打开 → 原样返回，不重演
 *  - 缺席天数一次最多推进一天 → 时钟前跳不会把花园一夜之间变光秃
 */
export function settle(ledger: Ledger, book: Book, today: string): Ledger {
  const last = ledger.lastSettled;
  if (last && today <= last) return ledger;

  const entered = lastEntered(book);
  const realAway = entered ? Math.max(0, daysBetween(entered, today)) : ledger.awayDays;
  const awayDays = Math.min(realAway, ledger.awayDays + 1);

  const opens = [
    ...ledger.opens.filter((o) => o.day !== today),
    { day: today, entered: book.enteredAt ? Object.values(book.enteredAt).includes(today) : false },
  ].slice(-KEEP_OPENS);

  return {
    ...ledger,
    lastSettled: today,
    awayDays,
    animals: animalsOf(book, today, ledger.animals),
    opens,
  };
}

/** 这一屏需要的一切，一次算完 */
export type Garden = {
  today: string;
  plants: Plant[];
  animals: string[];
  pose: Pose;
  awayDays: number;
  streak: number;
  /** 四科的汇总，给"哪块荒着"用 */
  banks: { bank: Bank; plants: number; formed: number; leaves: number; deep: number; dry: number }[];
};

export function gardenOf(book: Book, ledger: Ledger, today = dayKey()): Garden {
  const next = settle(ledger, book, today);
  const plants = plantsOf(book, today);
  const banks: Bank[] = ['pinyin', 'char', 'math', 'en'];

  return {
    today,
    plants,
    animals: next.animals,
    pose: poseOf(next.awayDays),
    awayDays: next.awayDays,
    streak: streakOf(book, today),
    banks: banks.map((bank) => {
      const list = plants.filter((p) => p.bank === bank);
      return {
        bank,
        plants: list.length,
        formed: list.filter((p) => p.formed).length,
        leaves: list.reduce((n, p) => n + p.units.length, 0),
        deep: list.reduce((n, p) => n + p.count.deep, 0),
        dry: list.reduce((n, p) => n + p.count.dry, 0),
      };
    }),
  };
}

/** 兽的清单：给界面用。`at` 只是显示顺序，不是门槛 */
export const ANIMAL_ORDER = ['snail', 'pinyin', 'char', 'math', 'en'] as const;

export const ANIMAL_NAME: Record<string, string> = {
  snail: '蜗牛',
  pinyin: '小鸟',
  char: '兔子',
  math: '刺猬',
  en: '松鼠',
};
