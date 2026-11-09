/**
 * 每一趟课的痕迹：走到第几屏、判了几题、错在哪一类。
 *
 * 账本（`progress.ts`）记的是「这个单元会不会」，它故意只认对错；
 * 屏级的东西——他在哪一屏走掉、哪一类错反复出现——从来没留下过。
 * 没有这份数据，节奏只能凭感觉调；有了它，家长那一屏也能说一句具体的话。
 */
import { dayKey } from './progress.ts';

export type SessionRecord = {
  day: string;
  levelId: string;
  /** 关名，家长读的那一行 */
  title: string;
  bank: string;
  /** 做到第几屏（1 起） */
  reached: number;
  /** 这一趟一共几屏 */
  screens: number;
  /** 判了几题 */
  judged: number;
  /** 错了几次 */
  wrong: number;
  /** 错得最多的那一类（诊断句原文） */
  topHint: string | null;
  /** 走完了，还是中途走的 */
  done: boolean;
};

const KEY = 'potato.sessions.v1';
/** 留多少条：够看两个月，又不会把 localStorage 撑爆 */
const KEEP = 200;

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // 隐私模式/被禁：记不下来就不能让整趟课崩掉
    return null;
  }
}

export function loadSessions(): SessionRecord[] {
  const raw = store()?.getItem(KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as SessionRecord[];
    return Array.isArray(list) ? list.filter((row) => row && typeof row.reached === 'number') : [];
  } catch {
    return [];
  }
}

export function appendSession(record: Omit<SessionRecord, 'day'>): void {
  const space = store();
  if (!space) return;
  const list = [...loadSessions(), { ...record, day: dayKey() }].slice(-KEEP);
  try {
    space.setItem(KEY, JSON.stringify(list));
  } catch {
    // 写不进去就算了：进度账本比这份痕迹重要，不能因为它把 saveBook 挤掉
  }
}

/** 这一关最近一次做到哪：目录用它说「上次做到 7/16 屏」 */
export function lastOf(levelId: string): SessionRecord | null {
  const list = loadSessions();
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].levelId === levelId) return list[i];
  }
  return null;
}
