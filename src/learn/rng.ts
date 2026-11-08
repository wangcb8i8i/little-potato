/**
 * 出题用的伪随机流。
 *
 * 单独一个文件，不是为了好看：自检要在 Node 里直接 import 出题函数，
 * 而 `lesson.ts` 顺着一路 import 到音节 JSON，会被 import attribute 拦下。
 * 把这条链剪断，英语的排课才验得动。
 */
export function rng(seed: number): () => number {
  let a = seed * 2654435761;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
