const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 0–99 的中文读法；超出范围原样返回，避免悄悄读错 */
export function cnNumber(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > 99) return String(value);
  if (value < 10) return DIGITS[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  const head = tens === 1 ? '十' : `${DIGITS[tens]}十`;
  return ones === 0 ? head : `${head}${DIGITS[ones]}`;
}

/**
 * 口算题读出来的整句：「四加五」。
 * 分段播「四」「加」「五」是三段独立录音，接起来会断成一截一截。
 */
export function mathSpeech(a: number, op: '+' | '-', b: number): string {
  return `${cnNumber(a)}${op === '+' ? '加' : '减'}${cnNumber(b)}`;
}

/**
 * 把中文句子里夹的阿拉伯数字换成中文读法。
 * 只用于中文文本：拼音朗读串（如 ba1）必须原样保留数字调。
 */
export function localizeNumbers(text: string): string {
  // 连数字两侧的空白一起吃掉，否则读起来会多出停顿
  return text.replace(/\s*\d+\s*/g, (digits) => cnNumber(Number(digits.trim())));
}
