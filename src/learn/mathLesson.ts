/**
 * 算术仓出题。
 *
 * 三种动作，都不是「四个数字里挑一个」：
 *   补过程 —— 8+5 拆成 8+□+□，孩子填的是「怎么凑十」，不是答案
 *   填空   —— 从一块数字板上拿一个数放进去
 *   建模   —— 先听情境定运算，再算结果
 *   位值   —— 把两位数的十位和个位分别填对
 */
import poolJson from './data/mathPool.json';
import teachJson from './data/mathTeach.json';
import { rng, type Item, type Plan, type Screen } from './lesson';
import { planKinds } from './sequence';
import { mathSpeech } from '../speech/numbers';
import { arcFrame, dueUnitsOf, pickTargets, retryOf, unitKey, type Book } from './progress';
import type { TeachCard } from './levels/pinyin';

type Problem = {
  id: string;
  category: string;
  op: '+' | '-';
  a: number;
  b: number;
  answer: number;
  steps?: [number, number];
  text?: string;
};
type Place = { id: string; value: number; tens: number; ones: number };
const POOL = poolJson as { problems: Problem[]; place: Place[] };

export type MathLevel = {
  bank: 'math';
  id: string;
  title: string;
  goal: string;
  category: string;
  practice: number;
  kinds: ('fill' | 'steps' | 'pair' | 'model' | 'place')[];
};

export const MATH_LEVELS: MathLevel[] = [
  {
    bank: 'math',
    id: 'ma-carry20',
    title: '20 以内进位加',
    goal: '遇到 8+5，先把 8 凑成 10',
    category: 'carry20',
    practice: 12,
    kinds: ['steps', 'pair', 'fill'],
  },
  {
    bank: 'math',
    id: 'ma-borrow20',
    title: '20 以内退位减',
    goal: '遇到 13−5，先减到 10',
    category: 'borrow20',
    practice: 12,
    kinds: ['steps', 'pair', 'fill'],
  },
  {
    bank: 'math',
    id: 'ma-place',
    title: '100 以内的数',
    goal: '两位数里，左边一位是十，右边一位是个',
    category: 'place',
    practice: 8,
    kinds: ['place'],
  },
  {
    bank: 'math',
    id: 'ma-100plain',
    title: '100 以内不进位加减',
    goal: '两位数加减一位数、整十数',
    category: 'plain100',
    practice: 12,
    kinds: ['fill'],
  },
  {
    bank: 'math',
    id: 'ma-100carry',
    title: '100 以内进退位',
    goal: '个位加超十、不够减，都要进位或借位',
    category: 'carry100',
    practice: 12,
    kinds: ['steps', 'pair', 'fill'],
  },
  {
    bank: 'math',
    id: 'ma-story',
    title: '应用题',
    goal: '听完一句话，先定用加还是用减，再算',
    category: 'story',
    practice: 10,
    kinds: ['model'],
  },
];

/** 一关管的题（用于算「这关做完没有」） */
export function unitsOf(level: MathLevel): string[] {
  return level.category === 'place'
    ? POOL.place.map((p) => p.id)
    : POOL.problems.filter((p) => p.category === level.category).map((p) => p.id);
}

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 数字板上的格子数 */
export const BOARD = 6;

/**
 * 一侧要用的偏移：近的留作「差一点」，全用远偏移错就都错在量级上，看不出错在哪。
 * 每一侧至少钉一个近的，剩下的从整段里抽。
 */
function offsetsFor(room: number, count: number, near: number, rand: () => number): number[] {
  const pool = Array.from({ length: room }, (_, i) => i + 1);
  const close = pool.filter((d) => d <= near);
  const out: number[] = [];
  if (close.length && count > 0) out.push(close[Math.floor(rand() * close.length)]);
  const rest = shuffled(pool.filter((d) => !out.includes(d)), rand);
  while (out.length < count && rest.length) out.push(rest.pop()!);
  return out.slice(0, count);
}

/**
 * 数字板：必含的值 + 若干干扰。
 * must 里的每一个都必须出现在板上——补过程题要填两个数，只钉住第一个，
 * 第二个就可能不在板上，孩子怎么点都错。
 *
 * 一个答案时**先定名次再填数**：按偏移抽出来的板子，答案永远不落在两端，
 * 「划掉最大和最小、点中间」不用算也能中——那是算术之外的一条路。
 * 两个必填值时名次由这两个值自己决定，控不了，只能保证它们都在板上。
 */
export function numberOptions(
  must: number | number[],
  rand: () => number,
  spread: number[] = [1, -1, 2, -2, 3, -3, 10, -10],
): number[] {
  const required = Array.isArray(must) ? must : [must];
  const answer = required[0];
  const range = Math.max(...spread.map((d) => Math.abs(d)));
  const near = Math.min(range, 3);

  if (required.length > 1) {
    // 必填值不去重：两个空要填同一个数时，板上就要有两张这个牌
    const board = [...required];
    const taken = new Set(required);
    for (const d of shuffled(spread, rand)) {
      if (board.length >= BOARD) break;
      const v = answer + d;
      if (v >= 0 && !taken.has(v)) {
        taken.add(v);
        board.push(v);
      }
    }
    return shuffled(board, rand);
  }

  // 两侧各有多少整数可用（越界的不摆）——名次的取值范围也是它决定的
  const below = Math.min(answer, range);
  const above = range;
  const lo = Math.max(0, BOARD - 1 - above);
  const hi = Math.min(BOARD - 1, below);
  const rank = lo + Math.floor(rand() * (hi - lo + 1));

  const values = new Set(required);
  for (const d of offsetsFor(below, rank, near, rand)) values.add(answer - d);
  for (const d of offsetsFor(above, BOARD - 1 - rank, near, rand)) values.add(answer + d);
  return shuffled([...values], rand);
}

function problemsOf(level: MathLevel): Problem[] {
  return POOL.problems.filter((p) => p.category === level.category);
}

function makeFill(p: Problem, rand: () => number, id: string): Item {
  return {
    kind: 'math-fill',
    id,
    unit: unitKey('math', p.id),
    a: p.a,
    op: p.op,
    b: p.b,
    answer: p.answer,
    options: numberOptions(p.answer, rand),
  };
}

function makeSteps(p: Problem, rand: () => number, id: string): Item | null {
  if (!p.steps) return null;
  return {
    kind: 'math-steps',
    id,
    unit: unitKey('math', p.id),
    a: p.a,
    op: p.op,
    b: p.b,
    steps: p.steps,
    options: numberOptions(p.steps, rand, [1, -1, 2, -2, 3, -3, 4, -4]),
  };
}

/**
 * 凑十找朋友：只问一个空——「还差几才凑成整十」。
 *
 * 答案直接取题库里的第一步，不自己算（10 − a % 10）：进位到 100 以内时凑的是整十，
 * 不是十，自己算一遍就会在 28+35 这种题上把空填到 2 以外去。
 * 这一步是补过程的前置动作：两步之间的配合可以错，但「七的朋友是三」不能不会。
 */
function makePair(p: Problem, rand: () => number, id: string): Item | null {
  if (!p.steps) return null;
  const [first] = p.steps;
  return {
    kind: 'math-pair',
    id,
    unit: unitKey('math', p.id),
    a: p.a,
    op: p.op,
    b: p.b,
    answer: first,
    target: p.op === '+' ? p.a + first : p.a - first,
    options: numberOptions(first, rand, [1, -1, 2, -2, 3, -3, 4, -4]),
  };
}

function makeModel(p: Problem, rand: () => number, id: string): Item | null {
  if (!p.text) return null;
  return {
    kind: 'math-model',
    id,
    unit: unitKey('math', p.id),
    text: p.text,
    op: p.op,
    a: p.a,
    b: p.b,
    answer: p.answer,
    options: numberOptions(p.answer, rand),
  };
}

function makePlace(p: Place, rand: () => number, id: string): Item {
  return {
    kind: 'math-place',
    id,
    unit: unitKey('math', p.id),
    value: p.value,
    tens: p.tens,
    ones: p.ones,
    // 数字板必须有 6 个不同的数字：只给三四个，孩子一眼就能排除
    options: shuffled([p.tens, p.ones, ...shuffled([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== p.tens && d !== p.ones), rand).slice(0, 4)], rand),
  };
}

/**
 * 反向：给定几捆十根与几根，选出这个数。
 *
 * 正着问只需要「看着数字分位」，倒着问才考「位值是什么」。
 * 干扰项里一定摆上数字倒置（34 → 43）与相邻十——这两种错才是位值没懂的样子。
 */
function makePlaceRev(p: Place, rand: () => number, id: string): Item {
  const flipped = p.ones * 10 + p.tens;
  const pool = [p.value, flipped, p.value + 10, p.value - 10, p.value + 1, p.value - 1]
    .filter((n) => n > 0 && n < 100)
    .filter((n, i, list) => list.indexOf(n) === i);
  return {
    kind: 'math-place-rev',
    id,
    unit: unitKey('math', p.id),
    value: p.value,
    tens: p.tens,
    ones: p.ones,
    options: shuffled(pool, rand).slice(0, 6),
  };
}

const TEACH = teachJson as Record<string, TeachCard[]>;

/**
 * 退位减的两条路。
 *
 * 平十：先把零头减掉、减到整十，再从整十里减去剩下的（题库的 steps 存的就是它）
 * 破十：借一个十出来减，再把剩下的加回去
 *
 * 破十不是平十的变体：它中途换号、换起点，而两步题默认「两段同号、都从 a 出发」，
 * 所以它进不了那道题——它只在这一屏上露面。
 *
 * 二十以内与一百以内的破十长得不一样，这是课本本来的样子：
 * 二十以内只有那一个十，从十减完把零头加回来（10−5=5、5+3=8）；
 * 一百以内是从十位借一个十给个位，先十几减几、再把剩下的整十加回来（12−5=7、7+20=27）。
 * 后者第一步正好落回孩子已经会的二十以内退位减。
 */
const WAY_SAY = {
  ten: '先把零头减掉，减到十',
  tens: '先把零头减掉，减到整十',
  borrow: '先从十里减，再把零头加回来',
  carryOne: '先借一个十过来减，再把整十加回来',
};

export function waysOf(p: Problem): TeachCard['ways'] {
  const ones = p.a % 10;
  const tens = p.a - ones;
  const rest = p.b - ones;
  const borrowed = ones + 10;
  const back = tens - 10;
  const under20 = p.a < 20;
  return [
    {
      name: '平十',
      say: under20 ? WAY_SAY.ten : WAY_SAY.tens,
      steps: [`${p.a} − ${ones} = ${tens}`, `${tens} − ${rest} = ${p.answer}`],
    },
    {
      name: '破十',
      say: under20 ? WAY_SAY.borrow : WAY_SAY.carryOne,
      steps: under20
        ? [`10 − ${p.b} = ${10 - p.b}`, `${10 - p.b} + ${ones} = ${p.answer}`]
        : [`${borrowed} − ${p.b} = ${borrowed - p.b}`, `${borrowed - p.b} + ${back} = ${p.answer}`],
    },
  ];
}

function waysCard(p: Problem): TeachCard {
  return {
    parts: [],
    display: [`${p.a} − ${p.b}`],
    speak: mathSpeech(p.a, p.op, p.b),
    note: `同一道 ${p.a}−${p.b}，两条路都能走到底。两边摆的不是两个答案，是两种拆法`,
    ways: waysOf(p),
  };
}

/** 有退位减、就该看见两条路的关卡 */
const WAYS_LEVELS = new Set(['borrow20', 'carry100']);

/** 这一趟摆哪一道：待办的是「最不熟」的那道，重复次数最少的先上讲台 */
function wayProblemOf(book: Book, targets: readonly string[], level: MathLevel): Problem | null {
  const pool = new Map(problemsOf(level).filter((p) => p.op === '-').map((p) => [p.id, p]));
  const rows = targets.map((unit) => pool.get(unit)).filter((p): p is Problem => !!p);
  if (!rows.length) return null;
  const seen = (p: Problem) => book.units[unitKey('math', p.id)]?.seen ?? 0;
  return [...rows].sort((a, b) => seen(a) - seen(b))[0];
}

export function planMathLesson(level: MathLevel, book: Book, today: string, seed: number, first = true): Plan {
  const rand = rng(seed + 61);

  const units = unitsOf(level);
  const retryAll = retryOf(book, units, 'math');
  const frame =
    level.practice >= 4
      ? arcFrame(book, units, today, 'math', retryAll.length === 0, rand)
      : { head: [], tail: [] };
  const warm = [...frame.head, ...frame.tail];
  const retry = retryAll.slice(0, Math.max(0, level.practice - warm.length));
  const targets = [
    ...frame.head,
    ...retry,
    ...pickTargets(
      book,
      units,
      today,
      Math.max(0, level.practice - retry.length - warm.length),
      new Set([...retry, ...warm]),
      'math',
      rand,
    ),
    ...frame.tail,
  ];
  const untracked = new Set(warm);

  // 退位减那一关每趟都摆一屏「同一道题两条路」：破十不在题库里，这是它唯一露面的地方。
  // 二十以内那关原来那两张卡就是平十的两步，对照屏已经摆全了，顶掉；
  // 一百以内那关的静态卡讲的是进位加，留着，对照屏排在它后面
  const staticCards = first ? (TEACH[level.id] ?? []) : [];
  const ways = WAYS_LEVELS.has(level.category) ? wayProblemOf(book, targets, level) : null;
  const cards = !ways
    ? staticCards
    : level.category === 'borrow20'
      ? [waysCard(ways)]
      : [...staticCards, waysCard(ways)];
  const screens: Screen[] = cards.map((card, i) => ({ kind: 'teach', card, index: i }));

  const kinds = planKinds(
    level.kinds[0],
    targets.length,
    level.kinds.slice(1).map((kind) => ({ kind, budget: Infinity })),
    seed + 61,
  );
  targets.forEach((unit, i) => {
    const id = `${level.id}-${i}`;
    let item: Item | null = null;
    if (level.category === 'place') {
      const p = POOL.place.find((x) => x.id === unit);
      // 每三道里有一道倒着问：同一批数，一面拆一面拼
      if (p) item = i % 3 === 2 ? makePlaceRev(p, rand, id) : makePlace(p, rand, id);
    } else {
      const p = problemsOf(level).find((x) => x.id === unit);
      if (p) {
        const kind = kinds[i];
        if (kind === 'model') item = makeModel(p, rand, id);
        else if (kind === 'steps') item = makeSteps(p, rand, id) ?? makeFill(p, rand, id);
        else if (kind === 'pair') item = makePair(p, rand, id) ?? makeFill(p, rand, id);
        else item = makeFill(p, rand, id);
      }
    }
    if (item) screens.push({ kind: 'item', item, index: screens.length, retry: false, untracked: untracked.has(unit) });
  });

  return { screens, judged: screens.filter((s) => s.kind === 'item').length };
}

/** 回炉：同一个知识点换一种问法——能补过程的补过程，否则填空 */
export function retryMath(level: MathLevel, item: Item, rand: () => number, id: string): Item {
  const unit = item.unit.split(':')[1];
  if (level.category === 'place') {
    const p = POOL.place.find((x) => x.id === unit);
    if (p) return makePlace(p, rand, id);
  }
  const p = POOL.problems.find((x) => x.id === unit);
  if (!p) return item;
  return makeSteps(p, rand, id) ?? makeFill(p, rand, id);
}

/**
 * 复习课：把三科里今天到期的题抽掉。
 *
 * 不能借 planMathLesson：它的题是按 category 找的，而到期清单跨关、跨类型。
 * 每道题自带 id 与类型，所以直接按 id 找回题目再出——这正是关内排课的底层动作。
 */
export function planMathReview(book: Book, today: string, seed: number, limit = 8): Plan {
  const rand = rng(seed + 71);
  const due = dueUnitsOf(book, 'math', today).slice(0, limit);
  const screens: Screen[] = [];

  for (const unit of due) {
    const id = `review-${screens.length}`;
    const place = POOL.place.find((x) => x.id === unit);
    if (place) {
      screens.push({ kind: 'item', item: makePlace(place, rand, id), index: screens.length, retry: false });
      continue;
    }
    const problem = POOL.problems.find((x) => x.id === unit);
    if (!problem) continue; // 题池改过、旧存档里留着已不存在的题号：跳过，不硬凑
    // 复习复的是「怎么想」：能补过程的先补过程
    const item = makeSteps(problem, rand, id) ?? makeFill(problem, rand, id);
    screens.push({ kind: 'item', item, index: screens.length, retry: false });
  }

  return { screens, judged: screens.length };
}
