/**
 * 英语科的形状：一关是一个场合，场合里三句「他要开口说的话」。
 *
 * 没有图、没有英文上屏。句子选的标准不是「常用词」，是「这个场合他得开口的那一句」——
 * 所以一关的单元就是这三句本身，进度记在句子上。
 *
 * 这里不带任何 JSON：自检与音频枚举都在 Node 里直接跑这一支。
 */

/** 一句话，以及它旁边两个只差一点点的邻居——听清考的就是这点差别 */
export type EnLine = {
  text: string;
  /** 这句的中文。和英文同屏、小一档——它既是意思，也是那一个字的第二次出现 */
  zh: string;
  /** 这句在场合里干什么用：答错时只说「这时候不是在道别」，不说答案 */
  when: string;
  near: { text: string; why: string }[];
};

/** 一轮对话：小豆说 ask，他该接 answer */
export type EnTurn = {
  ask: string;
  /** 问句的中文：不知道问的是什么，就没法选该接哪一句 */
  zh: string;
  answer: string;
};

export type EnLevel = {
  bank: 'en';
  id: string;
  title: string;
  goal: string;
  /** 这一趟判几题：三句各听清一次、各接一次 */
  practice: number;
  lines: EnLine[];
  turns: EnTurn[];
  /** 复习课是合成出来的：没有教的一拍 */
  teach?: boolean;
};

/** 一关管的单元：它那三句话。跨关重名的那几句算同一个单元 */
export function unitsOfEn(level: EnLevel): string[] {
  return level.lines.map((line) => line.text);
}

/** 这一句在这关里怎么用；找不到就不诊断（复习课的池子是跨关拼的） */
export function lineOf(level: EnLevel, text: string): EnLine | undefined {
  return level.lines.find((line) => line.text === text);
}

/** 这一句的那一轮对话：听清之后才轮得到它 */
export function turnOf(level: EnLevel, text: string): EnTurn | undefined {
  return level.turns.find((turn) => turn.answer === text);
}

/**
 * 要跟他说一遍的那几句。
 *
 * 首趟三句全教。之后只教还没稳住的那几句，最多三句——教是「跟着说」，不是讲课。
 */
export function teachLinesOf(level: EnLevel, held: (text: string) => boolean): EnLine[] {
  const open = level.lines.filter((line) => !held(line.text));
  return open.length ? open.slice(0, 3) : [];
}
