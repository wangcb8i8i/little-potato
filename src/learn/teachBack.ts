/**
 * 读一页：把这一关学过的字组成的词交给孩子读。
 *
 * 系统没有语音识别，听不到他读什么，所以「读」落在三件事上：
 * 他先自己大声读 → 小土豆照着他的读一遍 → 他判断小土豆读得像不像。
 *
 * 小土豆读错时换的是**同一页的另一个词**：两个字里只有一块不同，差别才听得出来；
 * 换成一个毫不相干的词，判断就退化成「是不是这个词」。同页的词都已有音频，不新增录音。
 */

import type { EnPhrase } from './enAttrs.ts';

export type TeachUnit = { unit: string; text: string; speak: string; py?: string; pic?: EnPhrase };

export type TeachRound = { unit: TeachUnit; mimic: string; mimicWrong: boolean };

/** 一轮里小土豆读错的概率 */
const WRONG_RATE = 0.5;

/** 一次最多读几个词：多了这一页读不完，收尾就成了第二堂课 */
const MAX_WORDS = 3;

export type PageWord = { w: string; py?: string };

/**
 * 排这一趟的几轮。
 *
 * @param page   这一关的一页词（pages.json）；小土豆读错的候选只能从这里取
 * @param withPy 拼音关把注音摆出来——这一页的产物是「看词读注音」
 */
export function planWordRounds(page: readonly PageWord[], rand: () => number, withPy = false): TeachRound[] {
  const words = page.slice(0, MAX_WORDS);
  if (!words.length) return [];

  const wrong = words.map(() => rand() < WRONG_RATE);
  // 全对等于没在读，全错等于在耍他：两头各留一轮
  if (words.length > 1) {
    if (wrong.every(Boolean)) wrong[Math.floor(rand() * words.length)] = false;
    else if (!wrong.some(Boolean)) wrong[Math.floor(rand() * words.length)] = true;
  }

  return words.map((word, index) => {
    const others = words.filter((other) => other.w !== word.w);
    // 差一个字的最先挑：孩子要比的是那一块，不是两个完全不同的词
    const near = others.filter((other) => [...other.w].some((ch) => word.w.includes(ch)));
    const pool = wrong[index] ? (near.length ? near : others) : [];
    const mimic = pool.length ? pool[Math.floor(rand() * pool.length)].w : word.w;
    return {
      unit: { unit: `word:${word.w}`, text: word.w, speak: word.w, py: withPy ? word.py : undefined },
      mimic,
      mimicWrong: mimic !== word.w,
    };
  });
}
