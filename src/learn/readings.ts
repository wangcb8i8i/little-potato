import raw from '@/learn/data/readings.json';

/**
 * 读的东西：一段有对照的文本，不是一道题。
 *
 * 逐字给拼音而不是让程序去切音节：切错一次孩子就记住一个错音，
 * 而一首诗只有二十几个字，手写一遍最省事也最可信。
 *
 * 轻声天生不带调号（了 le、子 zi、妈妈 mā ma）：它们是白话里必然要出现的东西，
 * 不带调号就是它们的正确写法，不是漏了往音。
 */
export type ReadLine = { zh: string; py: string[] };
/** 体裁：只喂念慢到什么程度，不上屏——这一屏没有标签，也没有账目 */
export type ReadKind = 'poem' | 'rhyme' | 'riddle' | 'couplet' | 'story';
export type Reading = { id: string; kind: ReadKind; lines: ReadLine[] };

export const READINGS = raw as Reading[];

/**
 * 洗牌袋：一轮里每一篇都过一次，空了再重洗。
 *
 * 为什么不是「排除当前、剩下的里随机挑」：那样某几篇会在很长一段里不露面，
 * 看上去像书架上只有两篇——孩子又不数篇数，只能靠“一样东西又来了”判断。
 */
let bag: string[] = [];

/** 换一篇：一轮出完再重洗，同一轮里不重复，也不与当前这篇重复 */
export function anotherReading(currentId: string): Reading {
  if (!bag.length) {
    bag = READINGS.map((one) => one.id).filter((id) => id !== currentId);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  const id = bag.shift();
  return READINGS.find((one) => one.id === id) ?? READINGS[0];
}
