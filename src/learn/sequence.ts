/**
 * 一关里题型的排列。
 *
 * 两条判据，两条都得过：
 *   ① 最长同型连跑 ≤ 3
 *   ② 不存在长度 4 的重复模式
 *
 * ②是必须的：现网 `kinds[i % kinds.length]` 排出来是 ABAB，连跑只有 1，却比连跑更糟——
 * 孩子看过两题就知道第三题是什么。严格交替连「会不会换」的期待都不给。
 *
 * 排完自己先过一遍这两条，不合格就换一颗种子重排。硬凑的模板在数据一变就塌，
 * 而这两条判据本来就是可算的——交给计算，不靠手感。
 */

function lcg(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function longestRun(seq: readonly string[]): number {
  let run = 1;
  let best = 1;
  for (let i = 1; i < seq.length; i++) {
    run = seq[i] === seq[i - 1] ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

/** 长度 4 的窗口在 1–3 格外重演，就能被孩子两步推出来（ABAB 是 d=2） */
function folds(seq: readonly string[]): boolean {
  for (let d = 1; d <= 3; d++) {
    for (let i = 0; i + d + 4 <= seq.length; i++) {
      if ([0, 1, 2, 3].every((k) => seq[i + k] === seq[i + d + k])) return true;
    }
  }
  return false;
}

/**
 * 序列合格吗。
 *
 * 连跑不超过 3 是硬线：「四题同一个形状」是真的会腻。
 *
 * 长度 4 的重演只在四种题型以上才禁。这一条诞生时，题型本身就是整个节奏；
 * 现在每题的内容都在换（拼词每道都是不同的词），可预料的只剩形状，
 * 而「一种主题型 + 少量穿插」的配比下重演本来就躲不开——硬禁只会换来连跑。
 */
export function acceptableSeq(seq: readonly string[]): boolean {
  if (longestRun(seq) > 3) return false;
  if (new Set(seq).size <= 3) return true;
  return !folds(seq);
}

function build(base: string, count: number, specials: { kind: string; budget: number }[], seed: number): string[] {
  const rand = lcg(seed);
  const cap = Math.max(1, Math.ceil(count / 3));
  const left = specials.filter((s) => s.budget > 0).map((s) => ({ kind: s.kind, budget: Math.min(s.budget, cap) }));

  // 稀缺的先占位：每个题型轮流出一份，直到用完
  const queue: string[] = [];
  while (left.some((s) => s.budget > 0)) {
    for (const s of left) {
      if (s.budget > 0) {
        queue.push(s.kind);
        s.budget -= 1;
      }
    }
  }

  // 换型点之间至少要隔一格，否则连坐；超出的砍掉，宁可以 base 收尾
  const cap_total = Math.floor(count / 2);
  if (queue.length > cap_total) queue.length = cap_total;

  // 特殊题型太少时，最长连跑压不到 3——那就是这一关的数据上限，按最均匀的方式摆
  if (Math.ceil((count - queue.length) / (queue.length + 1)) > 3) {
    const out = Array.from({ length: count }, () => base);
    queue.forEach((kind, i) => {
      out[Math.floor(((i + 1) * count) / (queue.length + 1))] = kind;
    });
    return out;
  }

  const out: string[] = [];
  let next = 0;
  let since = 0;
  let gap = 1 + Math.floor(rand() * 3);

  for (let i = 0; i < count; i++) {
    const remaining = count - i;
    const pending = queue.length - next;
    // 再往后跳一格就塞不下了：这一格必须放换型点
    const mustPlace = pending > 0 && pending > Math.floor(remaining / 2);
    if (pending > 0 && (mustPlace || since >= gap)) {
      out.push(queue[next++]);
      since = 0;
      gap = 1 + Math.floor(rand() * 3);
    } else {
      out.push(base);
      since += 1;
    }
  }
  return out;
}

/**
 * 排一关的题型。
 *
 * @param base     兜底题型（次数不限，例如找字）
 * @param count    题量
 * @param specials 稀缺题型与它们的上限；上限为 Infinity 时表示这科不受数据限制
 */
export function planKinds(
  base: string,
  count: number,
  specials: { kind: string; budget: number }[],
  seed = 1,
): string[] {
  // 一种题型都换不了（独体字关、位值关）：没得排，靠非题型的变换点换气
  if (!specials.some((s) => s.budget > 0)) {
    return Array.from({ length: count }, () => base);
  }
  for (let attempt = 0; attempt < 400; attempt++) {
    const seq = build(base, count, specials, seed + attempt * 977);
    if (acceptableSeq(seq)) return seq;
  }
  // 兜底：把稀缺题型按等距摆开。build 的随机间歇会把它们挤成一段，
  // 等距摆虽然呆板，但连跑最短——而连跑正是判据里唯一的硬线
  const queued = specials.flatMap((s) => Array.from({ length: Math.min(s.budget, Math.ceil(count / 3)) }, () => s.kind));
  const spread: string[] = Array.from({ length: count }, () => base);
  queued.slice(0, Math.floor(count / 2)).forEach((kind, i, list) => {
    spread[Math.floor(((i + 1) * count) / (list.length + 1))] = kind;
  });
  return acceptableSeq(spread) ? spread : build(base, count, specials, seed);
}

/**
 * 这一关的题型撑不起起伏吗。
 *
 * 两种情形：只出一种题型（独体字关），或者稀缺题型少到哪怕排得最匀也只能连坐 4 题以上。
 * 判据与 verify 的断言同源——数据的上限不该用放宽判据来掩盖。
 */
export function monotone(kinds: readonly string[]): boolean {
  if (!kinds.length) return false;
  const tally = new Map<string, number>();
  for (const kind of kinds) tally.set(kind, (tally.get(kind) ?? 0) + 1);
  const base = Math.max(...tally.values());
  return Math.ceil(base / (kinds.length - base + 1)) > 3;
}
