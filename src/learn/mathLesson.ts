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
import { rng, type Item, type Plan, type Screen } from './lesson';
import { pickTargets, unitKey, type Book } from './progress';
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
  kinds: ('fill' | 'steps' | 'model' | 'place')[];
};

export const MATH_LEVELS: MathLevel[] = [
  {
    bank: 'math',
    id: 'ma-carry20',
    title: '20 以内进位加',
    goal: '遇到 8+5，先把 8 凑成 10',
    category: 'carry20',
    practice: 12,
    kinds: ['steps', 'fill'],
  },
  {
    bank: 'math',
    id: 'ma-borrow20',
    title: '20 以内退位减',
    goal: '遇到 13−5，先减到 10',
    category: 'borrow20',
    practice: 12,
    kinds: ['steps', 'fill'],
  },
  {
    bank: 'math',
    id: 'ma-place',
    title: '100 以内的数',
    goal: '两位数里，左边一位是十，右边一位是个',
    category: 'place',
    practice: 12,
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
    kinds: ['steps', 'fill'],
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

export const MATH_BY_ID = new Map(MATH_LEVELS.map((l) => [l.id, l]));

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

/**
 * 数字板：必含的值 + 若干干扰。
 * must 里的每一个都必须出现在板上——补过程题要填两个数，只钉住第一个，
 * 第二个就可能不在板上，孩子怎么点都错。
 */
function numberOptions(
  must: number | number[],
  rand: () => number,
  spread: number[] = [1, -1, 2, -2, 3, -3, 10, -10],
): number[] {
  const required = Array.isArray(must) ? must : [must];
  const answer = required[0];
  const set = new Set(required);
  for (const d of shuffled(spread, rand)) {
    if (set.size >= 6) break;
    const v = answer + d;
    if (v >= 0 && v <= 100) set.add(v);
  }
  return shuffled([...set], rand);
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

const TEACH: Record<string, TeachCard[]> = {
  'ma-carry20': [
    { parts: ['8', '+2'], display: '10', speak: '八加二', note: '先看 8 差几个到 10' },
    { parts: ['+3'], display: '13', speak: '十加三', note: '剩下的 3 再加到 10 上' },
  ],
  'ma-borrow20': [
    { parts: ['13', '−3'], display: '10', speak: '十三减三', note: '先把零头减掉，减到 10' },
    { parts: ['−2'], display: '8', speak: '十减二', note: '再从 10 里减去剩下的' },
  ],
  'ma-place': [{ parts: ['3个十', '5个一'], display: '35', speak: '三十五', note: '左边的 3 是三个十' }],
  'ma-100plain': [{ parts: ['23', '+5'], display: '28', speak: '二十三加五', note: '个位加个位，十位不动' }],
  'ma-100carry': [{ parts: ['28', '+7'], display: '35', speak: '二十八加七', note: '个位 8+7 超过十，要往十位进一' }],
  'ma-story': [{ parts: ['一共', '还剩'], display: '＋ / −', speak: '一共用加，还剩用减', note: '先听是「一共」还是「还剩」' }],
};

export function planMathLesson(level: MathLevel, book: Book, today: string, seed: number): Plan {
  const rand = rng(seed + 61);
  const cards = TEACH[level.id] ?? [];
  const screens: Screen[] = cards.map((card, i) => ({ kind: 'teach', card, index: i }));

  const units = unitsOf(level);
  const targets = pickTargets(book, units, today, level.practice, new Set(), 'math');

  targets.forEach((unit, i) => {
    const id = `${level.id}-${i}`;
    let item: Item | null = null;
    if (level.category === 'place') {
      const p = POOL.place.find((x) => x.id === unit);
      if (p) item = makePlace(p, rand, id);
    } else {
      const p = problemsOf(level).find((x) => x.id === unit);
      if (p) {
        const kind = level.kinds[i % level.kinds.length];
        if (kind === 'model') item = makeModel(p, rand, id);
        else if (kind === 'steps') item = makeSteps(p, rand, id) ?? makeFill(p, rand, id);
        else item = makeFill(p, rand, id);
      }
    }
    if (item) screens.push({ kind: 'item', item, index: screens.length, retry: false });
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

export function problemOf(unit: string): Problem | undefined {
  return POOL.problems.find((p) => p.id === unit.split(':')[1]);
}
