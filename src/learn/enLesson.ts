/**
 * 英语科的内容入口。
 *
 * 规则在 `enAttrs.ts`（自检也要跑它，所以那一个不许带 JSON）；
 * 这里只负责把两份数据装进来，并给 App 用的那批函数。
 */
import levelsJson from './data/enLevels.json';
import picsJson from './data/enPics.json';
import type { EnLevel, EnPics } from './enAttrs';

export const EN_LEVELS = levelsJson as EnLevel[];
export const EN_PICS = picsJson as EnPics;

export { attrsOf, blockWrong, diffsOf, neighborsOf, pictureOf, unitsOfEn } from './enAttrs';
export type { Attrs, EnLevel, EnPhrase, EnPics } from './enAttrs';
