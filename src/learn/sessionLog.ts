/**
 * 每一趟课的痕迹：看了几张卡、做了几道题、错在哪一类。
 *
 * 分母只数「题」：教卡屏、回炉屏都不进分母——混在一起之后，
 * 「走到第 7 屏」既可能是看了七张卡，也可能是做了七道题，家长读不懂，
 * 而给课程加一张教卡就会让走完率自己往下掉。
 *
 * 账本（`progress.ts`）记的是「这个单元会不会」，它故意只认对错；
 * 屏级的东西——他在哪一段走掉、哪一类错反复出现——从来没留下过。
 * 没有这份数据，节奏只能凭感觉调；有了它，家长那一屏也能说一句具体的话。
 */
import { dayKey } from './progress.ts';

export type SessionRecord = {
  day: string;
  levelId: string;
  /** 关名，家长读的那一行 */
  title: string;
  bank: string;
  /** 开课时定下的记分题数：回炉插进来的屏不改变它 */
  planned: number;
  /** 真判了几道题 */
  judged: number;
  /** 摆了几张教卡 */
  taught: number;
  /** 这一趟插了几次回炉：因此多了几屏，但不进分母 */
  retried: number;
  /** 读一页里「小土豆读错时他指对了几个」：产品里唯一一条「他听不听」的信号 */
  pickRight: number;
  pickWrong: number;
  /** 错了几次（同一题错两下算两次） */
  wrong: number;
  /** 错得最多的那一类（诊断句原文）；没有就是 null */
  topHint: string | null;
  /** 做满了计划的题，还是中途走的 */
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

/** 旧记录只有「第几屏 / 共几屏」，分母里混着教卡：读的时候摊成题数，别把攒下的痕迹一次丢光 */
function normalize(row: Record<string, unknown>): SessionRecord | null {
  if (typeof row.planned === 'number' && typeof row.judged === 'number') return row as unknown as SessionRecord;
  if (typeof row.screens !== 'number') return null;
  return {
    day: String(row.day ?? ''),
    levelId: String(row.levelId ?? ''),
    title: String(row.title ?? ''),
    bank: String(row.bank ?? ''),
    planned: row.screens,
    judged: typeof row.reached === 'number' ? row.reached : 0,
    taught: 0,
    retried: 0,
    pickRight: 0,
    pickWrong: 0,
    wrong: typeof row.wrong === 'number' ? row.wrong : 0,
    topHint: (row.topHint as string | null) ?? null,
    done: Boolean(row.done),
  };
}

export function loadSessions(): SessionRecord[] {
  const raw = store()?.getItem(KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as Record<string, unknown>[];
    return Array.isArray(list) ? list.map(normalize).filter((row): row is SessionRecord => Boolean(row)) : [];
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

/** 这一关最近一次做到哪：目录用它说「上次做了 7/12 道题」 */
export function lastOf(levelId: string): SessionRecord | null {
  const list = loadSessions();
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].levelId === levelId) return list[i];
  }
  return null;
}
