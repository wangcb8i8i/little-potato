import { CHAR_LEVELS, type CharLevel } from './charLesson';

/**
 * 识字的组：偏旁/结构相同的一串关。
 *
 * 组名不是新造的概念——数据里 `radicalName` 就是家长认得的那个偏旁名，
 * 缺省的（独体字、常用字、一/土/心/又字旁）从关名去掉生成序号得到。
 */
export type CharGroup = { name: string; levels: CharLevel[] };

/** 关名尾巴上的生成序号：「独体字·一」「常用字·48」 */
const SERIAL = /[·\s]+(?:[一二三四五六七八九十]+|\d+)$/;

function nameOf(level: CharLevel): string {
  if (level.radicalName) return level.radicalName;
  return level.title.replace(SERIAL, '').replace(/\s+/g, '');
}

export const CHAR_GROUPS: CharGroup[] = (() => {
  const groups = new Map<string, CharGroup>();
  for (const level of CHAR_LEVELS) {
    const name = nameOf(level);
    const group = groups.get(name);
    if (group) group.levels.push(level);
    else groups.set(name, { name, levels: [level] });
  }
  return [...groups.values()];
})();

/** 关在组里的名字：「口字旁 第 2 关」。离开组上下文（事实清单、正文里）就用这一串 */
const NAMED = new Map<string, string>(
  CHAR_GROUPS.flatMap((group) => group.levels.map((level, i) => [level.id, `${group.name} 第 ${i + 1} 关`])),
);

export function charLevelName(level: CharLevel): string {
  return NAMED.get(level.id) ?? level.title;
}
