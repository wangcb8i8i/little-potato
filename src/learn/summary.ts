/**
 * 收尾那句话：给家长的，不是给孩子的。
 *
 * 孩子那一屏已经有花和「明天还会见到这几块」；家长打开目录看到的是 90 行指标。
 * 中间缺的就是这一句——今天做了什么、卡在哪、明天会不会再问。
 * 这些数据运行时全都有（诊断句就在手里），只是从来没留下来。
 */
import { BLEND_SM, BLEND_YM, STEP_FIRST, STEP_SECOND, TONE_MARK, TONE_TONE } from './feedback.ts';

/** 诊断句 → 家长读得懂的词。加一句诊断就要在这里加一条，自检会红 */
export const PARENT_WORD: Record<string, string> = {
  [BLEND_SM]: '声母',
  [BLEND_YM]: '韵母',
  [TONE_MARK]: '调号标在哪',
  [TONE_TONE]: '声调',
  [STEP_FIRST]: '凑十的第一步',
  [STEP_SECOND]: '凑十的第二步',
  '换一样东西': '认错了东西',
  '个数不对': '数量',
  '颜色不对': '颜色',
  '大小不对': '大小',
  // 说「再试一次」的那几处不带诊断：它只说明这一下不对，不指哪一块
  '再试一次': '',
};

export type ParentLineInput = {
  /** 判了几题 */
  judged: number;
  /** 错了几次（同一题错两下算两次） */
  wrong: number;
  /** 错得最多的那一类（诊断句原文）；没有就是 null */
  topHint: string | null;
  /** 明天还会见到的块数 */
  due: number;
  /** 走完了，还是中途走的 */
  done: boolean;
  /** 中途走时做到第几屏 */
  reached: number;
  screens: number;
};

/** 一句话，给家长。不用「掌握／巩固／能力」这类词——家长读的也是人话 */
export function parentLine(input: ParentLineInput): string {
  const { judged, wrong, topHint, due, done, reached, screens } = input;
  if (!done) {
    return `今天做到第 ${reached} 屏就走了${screens > 0 ? `（一共 ${screens} 屏）` : ''}，下次接着来。`;
  }
  if (judged === 0) return '这一趟只看了示范，还没做题。';
  if (wrong === 0) return `${judged} 题一次没卡${due > 0 ? `；明天会再问 ${due} 块。` : '。'}`;

  const word = topHint ? PARENT_WORD[topHint] : '';
  const where = word ? `，${wrong > 1 ? '都' : ''}卡在${word}上` : '';
  return `${judged} 题里错了 ${wrong} 次${where}${due > 0 ? `；明天会再问 ${due} 块。` : '。'}`;
}
