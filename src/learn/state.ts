import { TOTAL_SESSIONS, content, groupsIntroducedBy, phaseFor, stationsIntroducedBy } from './content';
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from './settings';
import type { Block, CharTally, CheckRecord, SessionStats } from './types';

const KEY = 'child-learning.learn.v3';
const DRAFT_KEY = 'child-learning.lesson.draft';

export const BLOCKS: Block[] = ['math', 'pinyin', 'char'];

export type SessionRecord = SessionStats & { n: number; date: string; block?: Block };

/** 一站的完成记录：孩子看到的是站，场由三站齐算出来 */
export type StationRun = {
  n: number;
  block: Block;
  date: string;
  correct: number;
  wrong: number;
  total: number;
  seconds: number;
  collected: string[];
};

export type LearnState = {
  version: 3;
  voiceUri: string | null;
  muted: boolean;
  /** 下一次要做的第几次（1 起） */
  sessionNo: number;
  history: SessionRecord[];
  /** 每一站各自的完成记录 */
  runs: StationRun[];
  /** 家长手上的旋钮：难度、题量、复习强度、题型 */
  settings: Settings;
  checks: CheckRecord[];
  /** 每个字的档案：见过的次数、认准的次数、错过的次数 */
  memory: Record<string, CharTally>;
  /**
   * 每站已经开过几遍，键是 `次数:站`。
   * 一遍 = 一次从头打开这一站（离开就记账），不是“做到完”才算；接着上次保留原来那一遍。
   */
  attempts: Record<string, number>;
};

export function defaultState(): LearnState {
  return {
    version: 3,
    voiceUri: null,
    muted: false,
    sessionNo: 1,
    history: [],
    runs: [],
    settings: DEFAULT_SETTINGS,
    checks: [],
    memory: {},
    attempts: {},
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
      runs: Array.isArray(parsed.runs) ? parsed.runs : [],
      settings: mergeSettings(parsed.settings),
      checks: Array.isArray(parsed.checks) ? parsed.checks : [],
      attempts: parsed.attempts && typeof parsed.attempts === 'object' ? parsed.attempts : {},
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

/** 这一场已经走完哪几站（按三科顺序给出） */
export function stationsDone(state: LearnState, n: number): Block[] {
  const seen = new Set(state.runs.filter((r) => r.n === n).map((r) => r.block));
  return BLOCKS.filter((b) => seen.has(b));
}

function attemptKey(n: number, block: Block): string {
  return `${n}:${block}`;
}

/** 下一遍的编号：从没开过就是第一遍 */
export function attemptSalt(state: LearnState, n: number, block: Block): number {
  return (state.attempts[attemptKey(n, block)] ?? 0) + 1;
}

/** 这一遍就此用掉：调用方把拿到的号码当场交给这一课，之后每次进来都是新的一遍 */
export function startAttempt(state: LearnState, n: number, block: Block): LearnState {
  const key = attemptKey(n, block);
  return { ...state, attempts: { ...state.attempts, [key]: attemptSalt(state, n, block) } };
}

/**
 * 走完一站：字档案照记，这一站落地。三站齐才算一场，场记进 history 并把第 N 次推到下一次。
 * 返回的 session 只有三站齐时才有值，用来给结束页汇总整场。
 */
export function completeStation(
  state: LearnState,
  n: number,
  block: Block,
  stats: SessionStats,
): { state: LearnState; session: SessionStats | null } {
  const memory = mergeTally(state.memory, stats.tally);
  const run: StationRun = {
    n,
    block,
    date: todayKey(),
    correct: stats.correct,
    wrong: stats.wrong,
    total: stats.total ?? stats.correct,
    seconds: stats.seconds,
    collected: stats.collected ?? [],
  };
  const runs = [...state.runs.filter((r) => !(r.n === n && r.block === block)), run];
  const mine = runs.filter((r) => r.n === n);
  const left = BLOCKS.filter((b) => !mine.some((r) => r.block === b));

  if (left.length) return { state: { ...state, memory, runs }, session: null };

  const session: SessionStats = {
    correct: mine.reduce((sum, r) => sum + r.correct, 0),
    wrong: mine.reduce((sum, r) => sum + r.wrong, 0),
    seconds: mine.reduce((sum, r) => sum + r.seconds, 0),
    answered: mine.reduce((sum, r) => sum + r.correct + r.wrong, 0),
    total: mine.reduce((sum, r) => sum + r.total, 0),
    collected: mine.flatMap((r) => r.collected),
  };
  const date = todayKey();
  // 一天里第二次做：字档案照记，但不再占一场，也不把这场重复写进历史
  const alreadyToday = state.history.some((h) => h.date === date && !h.partial);
  if (alreadyToday) return { state: { ...state, memory, runs }, session };

  return {
    state: {
      ...state,
      memory,
      runs,
      sessionNo: Math.min(n + 1, TOTAL_SESSIONS),
      history: [
        ...state.history.filter((h) => h.n !== n),
        { n, date, ...session },
      ].sort((a, b) => a.n - b.n),
    },
    session,
  };
}

/** 中途退出：记一次「来过」，但不推进第 N 次 */
export function recordPartial(
  state: LearnState,
  n: number,
  block: Block,
  stats: SessionStats,
): LearnState {
  const memory = mergeTally(state.memory, stats.tally);
  if (state.history.some((h) => h.n === n && !h.partial)) return { ...state, memory };
  const record: SessionRecord = { n, date: todayKey(), block, ...stats, partial: true };
  return {
    ...state,
    memory,
    history: [
      ...state.history.filter((h) => !(h.n === n && h.partial && h.block === block)),
      record,
    ].sort((a, b) => a.n - b.n),
  };
}

/** 今天是否已经完整做过一次：一天一次的门就看它 */
export function doneToday(state: LearnState): boolean {
  const today = todayKey();
  return state.history.some((h) => h.date === today && !h.partial);
}

/** 一次课做到一半的现场：回来能接着做，而不是从第一题重新开始 */
export type LessonDraft = {
  n: number;
  /** 哪一站的现场：换站就不该接着做 */
  block: Block;
  /** 这一遍的编号：题面跟着它，接着做就必须用同一个 */
  salt: number;
  /** 下一题的下标 */
  idx: number;
  collected: string[];
  correct: number;
  wrong: number;
  tally: Record<string, CharTally>;
  /** 已经花了多少秒 */
  seconds: number;
};

export function loadDraft(): LessonDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as LessonDraft;
    return typeof draft?.idx === 'number' && draft.idx > 0 ? draft : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: LessonDraft): void {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

export function clearDraft(): void {
  localStorage.removeItem(DRAFT_KEY);
}

export function resetLearning(state: LearnState): LearnState {
  return { ...state, sessionNo: 1, history: [], runs: [], checks: [], memory: {}, attempts: {} };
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
    lastSession: last,
    charCount: chars.size,
    groupCount: groups.length,
    stationCount: stations.length,
    nextNode: nodeTitle,
    totalMinutes: Math.round(minutes),
    week: weekProgress(state.history),
    missedCount: missed.length,
    leftSessions: Math.max(0, TOTAL_SESSIONS - state.sessionNo + 1),
  };
}
