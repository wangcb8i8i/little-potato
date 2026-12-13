import raw from '@/learn/data/readings.json';

/**
 * 读的东西：一段有对照的文本，不是一道题。
 *
 * 逐字给拼音而不是让程序去切音节：切错一次孩子就记住一个错音，
 * 而一首诗只有二十几个字，手写一遍最省事也最可信。
 */
export type ReadLine = { zh: string; py: string[] };
export type Reading = { id: string; lines: ReadLine[] };

export const READINGS = raw as Reading[];

/** 换一首：不重复当前这首，其余随便挑一首 */
export function anotherReading(currentId: string): Reading {
  const rest = READINGS.filter((one) => one.id !== currentId);
  return rest[Math.floor(Math.random() * rest.length)] ?? READINGS[0];
}
