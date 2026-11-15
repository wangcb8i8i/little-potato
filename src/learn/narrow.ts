/**
 * 第一击之后的梯子：把明显不沾边的候选划掉。
 *
 * 错一次只给他一句诊断（"声母换一个"），范围一点没收——那他的第二次尝试还是六分之一，
 * 于是"再试一次"退化成再猜一次。划掉两个，六分之一变成四分之一：
 * 既不揭晓答案，也不是让他原地撞。
 *
 * 两条硬约束：
 *  - 答案永远留在场上。划到答案就不是台阶，是揭晓。
 *  - 划完至少剩两个（答案 + 一个陪跑）。只剩两三个候选时划掉一个，等于把答案指出来。
 *
 * 这一份是纯函数：出题侧与自检侧都在用它，形状只有 `Item` 的类型，不拖任何 JSON 进来。
 */
import type { Item } from './lesson';

/** 划掉了哪几块。one 是单列候选，sm/ym 是拼合的两边 */
export type Narrow = { one: string[]; sm: string[]; ym: string[] };

export const NO_NARROW: Narrow = { one: [], sm: [], ym: [] };

function pickSome(
  options: readonly string[],
  answers: readonly string[],
  rand: () => number,
  tried: readonly string[] = [],
): string[] {
  const kept = new Set(answers);
  const wrong = options.filter((option) => !kept.has(option));
  // 剩下能给陪跑的名额：划掉之后场上还得有一个错的和一个对的
  const room = options.length - kept.size - 1;
  if (wrong.length < 3 || room < 1) return [];

  const shuffle = (list: string[]) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  // 先划他没碰过的：划掉他刚点过的那个，等于告诉他一件他已经知道的事，这一阶就白搭了
  const fresh = shuffle(wrong.filter((option) => !tried.includes(option)));
  const rest = shuffle(wrong.filter((option) => tried.includes(option)));
  // 六个里划两个、四个里划一个：四个划两个就只剩"二选一"，那不叫台阶
  const want = Math.min(wrong.length >= 5 ? 2 : 1, room);
  return [...fresh, ...rest].slice(0, want);
}

/** 这一题的候选与答案，摊成两列字符串，好让划的动作只有一处 */
export function optionListOf(item: Item): string[] {
  switch (item.kind) {
    case 'pick':
    case 'char-find':
    case 'char-flash':
    case 'char-near':
    case 'char-compose':
      return [...item.options];
    case 'en-pick':
    case 'en-find':
    case 'en-letter':
      return item.options.map((option) => option.text);
    case 'math-fill':
    case 'math-model':
    case 'math-pair':
    case 'math-steps':
    case 'math-place':
      return item.options.map(String);
    default:
      return [];
  }
}

export function answerListOf(item: Item): string[] {
  switch (item.kind) {
    case 'pick':
    case 'char-find':
    case 'char-flash':
    case 'char-near':
    case 'char-compose':
    case 'en-pick':
    case 'en-find':
      return [item.answer];
    case 'math-fill':
    case 'math-model':
    case 'math-pair':
      return [String(item.answer)];
    // 两项的值都得保住：凑十的答案可能就是同一个数要拿两次
    case 'math-steps':
      return item.steps.map(String);
    case 'math-place':
      return [String(item.tens), String(item.ones)];
    default:
      return [];
  }
}

/**
 * @param tried 他刚才落的那一下。划掉的优先选他没碰过的——他刚点过的那个已经被这一下排除了，
 *              再把它划掉等于白划一阶
 */
export function narrowOf(
  item: Item,
  rand: () => number,
  tried?: { one?: string | null; sm?: string | null; ym?: string | null },
): Narrow {
  if (item.kind === 'blend') {
    const smTried = tried?.sm ? [tried.sm] : [];
    const ymTried = tried?.ym ? [tried.ym] : [];
    return {
      one: [],
      sm: tried?.sm !== item.answerSm ? pickSome(item.smPool, [item.answerSm], rand, smTried) : [],
      ym: tried?.ym !== item.answerYm ? pickSome(item.ymPool, [item.answerYm], rand, ymTried) : [],
    };
  }
  // 归族是多选、拼词是两格、标调是两个维度：划掉一块帮不上忙，这三类不划
  return { ...NO_NARROW, one: pickSome(optionListOf(item), answerListOf(item), rand, tried?.one ? [tried.one] : []) };
}
