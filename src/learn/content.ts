import raw from './data/content.json';
import { displaySyllable } from './pinyin';
import type { CharEntry, ContentData, Group, RawContentData, SessionRow, Station } from './types';

export { displaySyllable };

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
