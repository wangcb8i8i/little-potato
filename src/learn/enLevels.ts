/**
 * 英语的内容入口：九关，一关一个场合。
 *
 * 数据里只有句子、它的两个近邻、和这一句在场合里干什么用——
 * 图与英文字都不再进这一科，所以这里没有第二份数据要装。
 */
import scenesJson from './data/enScenes.json';
import type { EnLevel } from './enScene';

export const EN_LEVELS = scenesJson as EnLevel[];

export { lineOf, turnOf, unitsOfEn, teachLinesOf } from './enScene';

const SCENE_OF = new Map(EN_LEVELS.flatMap((level) => level.lines.map((line) => [line.text, level.title] as const)));

/** 这一句是哪个场合学的：收尾屏上说「明天还会见到」，不能把英文摆上屏 */
export function sceneOfText(text: string): string | undefined {
  return SCENE_OF.get(text);
}
export type { EnLevel, EnLine, EnTurn } from './enScene';
