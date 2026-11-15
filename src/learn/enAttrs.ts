/**
 * 英语科的"一句话由哪几块拼成"。
 *
 * 一个短语是四块的乘积：物体 × 颜色 × 尺寸 × 个数。
 * 图不是"一句话一张图"，是这四块画出来的——所以 16 张物体图能撑起 48 个短语。
 *
 * 干扰项只许差一块：差两块等于送分（扫一眼就知道不是它），差零块就是答案本身。
 * 这条既是出题规则，也是内容编排的约束——一关里每句话都得有至少三个"只差一块"的邻居，
 * 否则错项只能硬凑，而硬凑出来的错项孩子一排除就中了。
 *
 * 这里不 import 任何 JSON：自检要在 Node 里直接跑它，带 JSON 的模块会被 import attribute 拦下。
 */
export type EnPhrase = { text: string; obj: string; n: number; color?: string; size?: string; letter?: string };

export type EnLevel = {
  bank: 'en';
  id: string;
  title: string;
  goal: string;
  practice: number;
  /** 这一关要考的句子 */
  phrases: EnPhrase[];
  /**
   * 这一关要教的三个句子，每句配一句它站得进去的英文。
   *
   * 手写，不按「这一趟最不熟」挑：例句是人写的，每天换三句就得写 48 条且天天变。
   * 挑的是这一关的「变量代表」——红和绿那一关，red 与 green 各摆一次。
   */
  teach: { text: string; say: string }[];
  /**
   * 选项池，默认同 phrases。
   * 复习课要跨关收到期清单——池子留在各自的关里，考的是它们。
   */
  draw?: EnPhrase[];
  /** 字母关：短语就是字母本身，图换成字母牌，干扰项取形近字母 */
  letter?: boolean;
};

export type EnPics = {
  colors: Record<string, string>;
  sizes: Record<string, number>;
  counts: number[];
  /** 没有颜色属性的物体照着这一份上色：玩具和动物不该被"红绿"这两个词绑住 */
  plain: Record<string, string>;
};

export type Attrs = { obj: string; n: number; color: string | null; size: string | null };

export const ATTR_KEYS = ['obj', 'n', 'color', 'size'] as const;

/** 一关管的单元：它的八句话。跨关重名的那几句算同一个单元 */
export function unitsOfEn(level: EnLevel): string[] {
  return level.phrases.map((phrase) => phrase.text);
}

export function attrsOf(phrase: EnPhrase): Attrs {
  return { obj: phrase.obj, n: phrase.n, color: phrase.color ?? null, size: phrase.size ?? null };
}

/** 两句之间差几块 */
export function diffsOf(a: EnPhrase, b: EnPhrase): number {
  const x = attrsOf(a);
  const y = attrsOf(b);
  let d = 0;
  for (const k of ATTR_KEYS) if (x[k] !== y[k]) d += 1;
  return d;
}

/** 选项池：复习课要跨关凑干扰项，池子比要考的句子宽 */
export function drawOf(level: EnLevel): EnPhrase[] {
  return level.draw ?? level.phrases;
}

/** 只差一块的那些：它们才是合格的干扰项 */
export function neighborsOf(phrase: EnPhrase, pool: readonly EnPhrase[]): EnPhrase[] {
  return pool.filter((other) => other.text !== phrase.text && diffsOf(phrase, other) === 1);
}

/** 四元组就是图的身份：两张图相同，这道题就有两个正确答案 */
export function pictureOf(phrase: EnPhrase): string {
  // 字母牌的身份就是那个字母本身：不算这一条，26 张字母牌全是同一张图
  if (phrase.letter) return `letter/${phrase.letter}`;
  const a = attrsOf(phrase);
  return [a.obj, a.color ?? '-', a.size ?? '-', `x${a.n}`].join('/');
}

/** 差的是哪一块——答错之后只说这一句，不说答案 */
export function blockWrong(picked: EnPhrase, answer: EnPhrase): (typeof ATTR_KEYS)[number] | null {
  const p = attrsOf(picked);
  const a = attrsOf(answer);
  const bad = ATTR_KEYS.filter((k) => p[k] !== a[k]);
  return bad.length === 1 ? bad[0] : null;
}
