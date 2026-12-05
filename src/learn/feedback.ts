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
/** 拼词：两个字的顺序题，哪个位置不对说哪个 */
export const BUILD_FIRST = '第一个字不对';
export const BUILD_SECOND = '第二个字不对';
/** 归族：少点与多点是两种错，只说方向不说哪个字 */
export const FAMILY_MISSING = '还有别的字也是这个偏旁';
export const FAMILY_EXTRA = '有一个字不带这个偏旁';
/** 同音字：同上，但说的是音 */
export const SOUNDS_MISSING = '还有别的字也是这个音';
export const SOUNDS_EXTRA = '有一个字的音不一样';
/** 数位：说格子不说「十位/个位」——孩子指得着格子，指不着抽象的词 */
export const PLACE_TENS = '左边那格不对';
export const PLACE_ONES = '右边那格不对';
/** 听音选音节：差在开头（声母）还是后面（韵母、韵尾） */
export const SYL_HEAD = '前面那块不一样';
export const SYL_TAIL = '后面的不一样';
/** 听音找字：他点的是另一个字，读的自然是别的音 */
export const FIND_OTHER = '你点的字读别的音';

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

/** 拼词：他摆的两个字，哪个位置不对 */
export function buildHint(filled: readonly string[], chars: readonly [string, string]): string | null {
  if (filled[0] !== chars[0]) return BUILD_FIRST;
  if (filled[1] !== chars[1]) return BUILD_SECOND;
  return null;
}

/** 归族：judgeSet 已经算出差几个、多几个，这里只决定说哪一句 */
export function familyHint(missing: number, extra: number): string | null {
  if (missing > 0) return FAMILY_MISSING;
  if (extra > 0) return FAMILY_EXTRA;
  return null;
}

export function soundsHint(missing: number, extra: number): string | null {
  if (missing > 0) return SOUNDS_MISSING;
  if (extra > 0) return SOUNDS_EXTRA;
  return null;
}

/** 数位：哪一格不对 */
export function placeHint(filled: readonly number[], tens: number, ones: number): string | null {
  if (filled[0] !== tens) return PLACE_TENS;
  if (filled[1] !== ones) return PLACE_ONES;
  return null;
}

/** 声调符号拆掉，只剩字母；同一个音的不同声调，拆完就一样了 */
const TONE_FOLD: Record<string, string> = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'ü', ǘ: 'ü', ǚ: 'ü', ǜ: 'ü',
};
function lettersOf(text: string): string {
  let out = '';
  for (const ch of text) out += TONE_FOLD[ch] ?? ch;
  return out;
}

/**
 * 听音选音节：差的是一开头那块，还是后面那块。
 * 拆掉调号之后还一样，说明他只是把调听成了另一个——那是声调的事，不能说成声母韵母。
 */
export function syllableHint(picked: string, answer: string): string | null {
  if (picked === answer) return null;
  const a = [...lettersOf(picked)];
  const b = [...lettersOf(answer)];
  if (a.join('') === b.join('')) return TONE_TONE;
  const at = a.findIndex((ch, i) => ch !== b[i]);
  // 声母最多两个字母（zh/ch/sh）：前两位以内的差别是开头那块；
  // 一个把另一个全包住（an 与 ang）时差在末尾
  return at < 0 || at > 1 ? SYL_TAIL : SYL_HEAD;
}
