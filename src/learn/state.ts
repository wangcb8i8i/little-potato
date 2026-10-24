import { TOTAL_SESSIONS, content, groupsIntroducedBy, phaseFor, stationsIntroducedBy } from './content';
import type { CharTally, CheckRecord, SessionStats } from './types';

const KEY = 'child-learning.learn.v3';

export type SessionRecord = SessionStats & { n: number; date: string };

export type LearnState = {
  version: 3;
  onboarded: boolean;
  name: string;
  voiceUri: string | null;
  muted: boolean;
  /** 下一次要做的第几次（1 起） */
  sessionNo: number;
  history: SessionRecord[];
  checks: CheckRecord[];
  /** 每个字的档案：见过的次数、认准的次数、错过的次数 */
  memory: Record<string, CharTally>;
};

export function defaultState(): LearnState {
  return {
    version: 3,
    onboarded: false,
    name: '小朋友',
    voiceUri: null,
    muted: false,
    sessionNo: 1,
    history: [],
    checks: [],
    memory: {},
  };
}

export function todayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;
}

export function loadState(): LearnState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<LearnState>;
    const base = defaultState();
    return {
      ...base,
      ...parsed,
      version: 3,
      sessionNo: Math.min(Math.max(parsed.sessionNo ?? 1, 1), TOTAL_SESSIONS),
      history: Array.isArray(parsed.history) ? parsed.history : [],
      checks: Array.isArray(parsed.checks) ? parsed.checks : [],
    };
  } catch {
    return defaultState();
  }
}

export function saveState(state: LearnState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

/** 把一次会话里每个字的结果并进已有档案：次数相加，日期取最新的那次 */
function mergeTally(
  memory: Record<string, CharTally>,
  tally: Record<string, CharTally> | undefined,
): Record<string, CharTally> {
  if (!tally) return memory;
  const next = { ...memory };
  for (const [ch, add] of Object.entries(tally)) {
    const prev = next[ch] ?? { seen: 0, hit: 0, miss: 0, last: '' };
    next[ch] = {
      seen: prev.seen + add.seen,
      hit: prev.hit + add.hit,
      miss: prev.miss + add.miss,
      last: add.last > prev.last ? add.last : prev.last,
    };
  }
  return next;
}

/** 距今天几天（今天 = 0） */
export function daysSince(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const then = new Date(y, m - 1, d, 12).getTime();
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  return Math.max(0, Math.round((now.getTime() - then) / 86400000));
}

/** 那一天所在周的周一 */
function mondayOf(date: Date): Date {
  const monday = new Date(date);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

/**
 * 节奏按周算，不按天：排期是每周 3 次，用隔天来的家庭不该被「连续天数」判成失败。
 * streak 是「连着几周都够了」，本周还没够不归零——周中看它没有意义。
 */
export function weekProgress(history: SessionRecord[]): {
  done: number;
  target: number;
  met: boolean;
  streak: number;
} {
  const target = 3;
  const monday = mondayOf(new Date());
  const from = todayKey(monday);
  const to = todayKey(new Date());
  const done = history.filter((h) => !h.partial && h.date >= from && h.date <= to).length;

  const perWeek = new Map<string, number>();
  for (const h of history) {
    if (h.partial) continue;
    const [y, m, d] = h.date.split('-').map(Number);
    const key = todayKey(mondayOf(new Date(y, m - 1, d)));
    perWeek.set(key, (perWeek.get(key) ?? 0) + 1);
  }

  const cursor = mondayOf(new Date());
  if ((perWeek.get(todayKey(cursor)) ?? 0) < target) cursor.setDate(cursor.getDate() - 7);
  let streak = 0;
  while ((perWeek.get(todayKey(cursor)) ?? 0) >= target) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }

  return { done, target, met: done >= target, streak };
}

export function completeSession(
  state: LearnState,
  n: number,
  stats: SessionStats,
): LearnState {
  const record: SessionRecord = { n, date: todayKey(), ...stats };
  return {
    ...state,
    sessionNo: Math.min(n + 1, TOTAL_SESSIONS),
    memory: mergeTally(state.memory, stats.tally),
    history: [...state.history.filter((h) => h.n !== n), record].sort((a, b) => a.n - b.n),
  };
}

/** 中途退出：记一次「来过」，但不推进第 N 次 */
export function recordPartial(state: LearnState, n: number, stats: SessionStats): LearnState {
  const memory = mergeTally(state.memory, stats.tally);
  if (state.history.some((h) => h.n === n && !h.partial)) return { ...state, memory };
  const record: SessionRecord = { n, date: todayKey(), ...stats, partial: true };
  return {
    ...state,
    memory,
    history: [...state.history.filter((h) => !(h.n === n && h.partial)), record].sort((a, b) => a.n - b.n),
  };
}

/** 今天是否已经完整做过一次：一天一次的门就看它 */
export function doneToday(state: LearnState): boolean {
  const today = todayKey();
  return state.history.some((h) => h.date === today && !h.partial);
}

export function resetLearning(state: LearnState): LearnState {  return { ...state, sessionNo: 1, history: [], checks: [], memory: {} };
}

export function recordCheck(state: LearnState, record: CheckRecord): LearnState {
  return {
    ...state,
    checks: [...state.checks.filter((check) => check.node !== record.node), record],
  };
}

/** 已做到第几次：取历史里最大的一次（没做过就是 0） */
export function learnedUpTo(state: LearnState): number {
  return state.history.length ? Math.max(...state.history.map((h) => h.n)) : 0;
}

/** 错过至少一次的字，按错得多少排；家长页与复习取位都用它 */
export function missedChars(state: LearnState): { ch: string; miss: number; last: string }[] {
  return Object.entries(state.memory)
    .filter(([, tally]) => tally.miss > 0)
    .sort((a, b) => b[1].miss - a[1].miss || b[1].last.localeCompare(a[1].last))
    .map(([ch, tally]) => ({ ch, miss: tally.miss, last: tally.last }));
}

export function summary(state: LearnState) {
  const last = state.history.length ? Math.max(...state.history.map((h) => h.n)) : 0;
  const groups = groupsIntroducedBy(last);
  const chars = new Set(groups.flatMap((g) => g.chars));
  const stations = stationsIntroducedBy(last);
  const phase = phaseFor(Math.min(state.sessionNo, TOTAL_SESSIONS));
  const nodeTitle = content.arithmetic.nodes.find((node) => node.id === phase.id)?.title ?? phase.id;
  const minutes = state.history.reduce((sum, h) => sum + h.seconds, 0) / 60;
  const missed = missedChars(state);
  return {
    doneSessions: state.history.filter((h) => !h.partial).length,
    visits: state.history.length,
    lastSession: last,
    charCount: chars.size,
    groupCount: groups.length,
    stationCount: stations.length,
    nextNode: nodeTitle,
    totalMinutes: Math.round(minutes),
    week: weekProgress(state.history),
    missedCount: missed.length,
  };
}
