import { TOTAL_SESSIONS, content, groupsIntroducedBy, phaseFor, stationsIntroducedBy } from './content';
import type { CheckRecord, SessionStats } from './types';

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

export function completeSession(
  state: LearnState,
  n: number,
  stats: SessionStats,
): LearnState {
  const record: SessionRecord = { n, date: todayKey(), ...stats };
  return {
    ...state,
    sessionNo: Math.min(n + 1, TOTAL_SESSIONS),
    history: [...state.history.filter((h) => h.n !== n), record].sort((a, b) => a.n - b.n),
  };
}

/** 中途退出：点亮今天、记一次「来过」，但不推进第 N 次 */
export function recordPartial(state: LearnState, n: number, stats: SessionStats): LearnState {
  if (state.history.some((h) => h.n === n && !h.partial)) return state;
  const record: SessionRecord = { n, date: todayKey(), ...stats, partial: true };
  return {
    ...state,
    history: [...state.history.filter((h) => !(h.n === n && h.partial)), record].sort((a, b) => a.n - b.n),
  };
}

/** 今天是否已经完整做过一次：一天一次的门就看它 */
export function doneToday(state: LearnState): boolean {
  const today = todayKey();
  return state.history.some((h) => h.date === today && !h.partial);
}

export function resetLearning(state: LearnState): LearnState {
  return { ...state, sessionNo: 1, history: [], checks: [] };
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

export function summary(state: LearnState) {
  const last = state.history.length ? Math.max(...state.history.map((h) => h.n)) : 0;
  const groups = groupsIntroducedBy(last);
  const chars = new Set(groups.flatMap((g) => g.chars));
  const stations = stationsIntroducedBy(last);
  const phase = phaseFor(Math.min(state.sessionNo, TOTAL_SESSIONS));
  const nodeTitle = content.arithmetic.nodes.find((node) => node.id === phase.id)?.title ?? phase.id;
  const minutes = state.history.reduce((sum, h) => sum + h.seconds, 0) / 60;
  return {
    doneSessions: state.history.filter((h) => !h.partial).length,
    visits: state.history.length,
    lastSession: last,
    charCount: chars.size,
    groupCount: groups.length,
    stationCount: stations.length,
    nextNode: nodeTitle,
    totalMinutes: Math.round(minutes),
  };
}
