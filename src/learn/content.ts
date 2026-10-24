import raw from './data/content.json';
import type { CharEntry, ContentData, Group, RawContentData, SessionRow, Station } from './types';

/** 6 个单韵母的四个声调符号，标调表只此一份 */
const TONED: Record<string, string> = {
  a: 'āáǎà',
  o: 'ōóǒò',
  e: 'ēéěè',
  i: 'īíǐì',
  u: 'ūúǔù',
  v: 'ǖǘǚǜ',
};

/** 标哪几个字母上：有 a 标 a，没有 a 就标 o 或 e，iu/ui 标后一个元音 */
function markIndex(base: string): number {
  for (const vowel of ['a', 'o', 'e']) {
    const index = base.indexOf(vowel);
    if (index >= 0) return index;
  }
  for (let i = base.length - 1; i >= 0; i--) {
    if (TONED[base[i]]) return i;
  }
  return -1;
}

/**
 * 朗读串（数字调）→ 规范带调写法：ba1 → bā、liu2 → liú、v4 → ǜ、jun1 → jūn。
 * j/q/x 后的 ü 拼写为 u，所以 ju4 直接得到 jù，不需要额外的去两点规则。
 */
export function displaySyllable(speak: string): string {
  const tone = Number(speak.slice(-1));
  const base = speak.replace(/[1-5]$/, '');
  const plain = base.replace(/v/g, 'ü');
  if (!(tone >= 1 && tone <= 4)) return plain;
  const index = markIndex(base);
  if (index < 0) return plain;
  const marked = TONED[base[index]][tone - 1];
  return base.slice(0, index).replace(/v/g, 'ü') + marked + base.slice(index + 1).replace(/v/g, 'ü');
}

const rawContent = raw as unknown as RawContentData;

export const content: ContentData = {
  ...rawContent,
  stations: rawContent.stations.map((station) => ({
    ...station,
    syllables: station.syllables.map((syl) => ({
      parts: syl.show,
      display: displaySyllable(syl.speak),
      speak: syl.speak,
    })),
  })),
};

export const charByChar = new Map<string, CharEntry>(content.chars.map((c) => [c.ch, c]));
export const groupById = new Map<string, Group>(content.groups.map((g) => [g.id, g]));

/** 排期里真正会上的新字：进度的分母用它，不是内容库里的字总数 */
export const PLANNED_CHARS = new Set(
  content.schedule.flatMap((row) => row.newGroups).flatMap((id) => groupById.get(id)?.chars ?? []),
).size;
/** 拼音站总数（进度分母） */
export const PLANNED_STATIONS = content.stations.length;
export const stationById = new Map<string, Station>(content.stations.map((s) => [s.id, s]));
export const sessionAt = (n: number): SessionRow =>
  content.schedule[Math.min(Math.max(n, 1), content.schedule.length) - 1];

export const TOTAL_SESSIONS = content.schedule.length;

/** 前 n 次（含）已上新的识字组 */
export function groupsIntroducedBy(n: number): Group[] {
  return content.schedule
    .filter((row) => row.n <= n)
    .flatMap((row) => row.newGroups)
    .map((id) => groupById.get(id))
    .filter((g): g is Group => Boolean(g));
}

export function stationsIntroducedBy(n: number): Station[] {
  return content.schedule
    .filter((row) => row.n <= n)
    .map((row) => (row.py.kind === 'station' ? row.py.newStation : null))
    .filter((id): id is string => Boolean(id))
    .map((id) => stationById.get(id))
    .filter((s): s is Station => Boolean(s));
}

export function phaseFor(n: number) {
  return content.arithmetic.phases.find((p) => n >= p.start && n <= p.end) ?? content.arithmetic.phases[0];
}
