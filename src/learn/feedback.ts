/**
 * 答错之后说什么。
 *
 * 只说「缺哪一块」，不说答案——答案是下一句（演示）的事。
 * 他自己交出的那一份答案里已经写着诊断，判定之前就能读出来：
 * 拼读错在一半，标调错在位置或声调，补过程错在某一步。
 *
 * 两半都错、两步都错就不猜了：这时候说什么都是噪音，直接重念再演。
 */

export const BLEND_SM = '声母换一个';
export const BLEND_YM = '韵母换一个';
export const TONE_MARK = '标错地方了';
export const TONE_TONE = '调不对，再听一遍';
export const STEP_FIRST = '第一步不对';
export const STEP_SECOND = '第二步不对';

/** 拼读：对上的那一半说明另一半错了 */
export function blendHint(
  pick: { sm: string; ym: string },
  answer: { sm: string; ym: string },
): string | null {
  const smOk = pick.sm === answer.sm;
  const ymOk = pick.ym === answer.ym;
  if (smOk && !ymOk) return BLEND_YM;
  if (ymOk && !smOk) return BLEND_SM;
  return null;
}

/** 标调：两个维度分开说——标在哪里，和第几声，是两种不同的错 */
export function toneHint(
  pick: { at: number; tone: number },
  answer: { at: number; tone: number },
): string | null {
  const atOk = pick.at === answer.at;
  const toneOk = pick.tone === answer.tone;
  if (toneOk && !atOk) return TONE_MARK;
  if (atOk && !toneOk) return TONE_TONE;
  return null;
}

/** 补过程：先看第一步，第一步对了才轮得到第二步 */
export function stepsHint(pick: readonly number[], steps: readonly [number, number]): string | null {
  if (pick[0] !== steps[0]) return STEP_FIRST;
  if (pick[1] !== steps[1]) return STEP_SECOND;
  return null;
}
