const SESSION_KEY = 'child-learning.session';
const SOFT_MINUTES = 10;
const WARN_MINUTES = 13;
const HARD_MINUTES = 15;

export type SessionPhase = 'free' | 'wrap-up' | 'closed';

type SessionState = {
  startedAt: number;
  tasksCompleted: number;
};

function readSession(): SessionState | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    if (typeof parsed.startedAt !== 'number') return null;
    return {
      startedAt: parsed.startedAt,
      tasksCompleted:
        typeof parsed.tasksCompleted === 'number'
          ? parsed.tasksCompleted
          : 0,
    };
  } catch {
    return null;
  }
}

function writeSession(state: SessionState): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch {
    // 存储不可用时，session 退化为内存计时
  }
}

function devScale(): number {
  if (!import.meta.env.DEV) return 1;
  const params = new URLSearchParams(window.location.search);
  const value = Number(params.get('sessionScale'));
  return Number.isFinite(value) && value > 0 ? value : 1;
}

export function startSession(): SessionState {
  const existing = readSession();
  if (existing) return existing;
  const state = { startedAt: Date.now(), tasksCompleted: 0 };
  writeSession(state);
  return state;
}

export function getSession(): SessionState {
  return readSession() ?? startSession();
}

export function getElapsedMinutes(): number {
  const session = getSession();
  return ((Date.now() - session.startedAt) / 60000) * devScale();
}

export function getSessionPhase(): SessionPhase {
  const elapsed = getElapsedMinutes();
  if (elapsed >= HARD_MINUTES) return 'closed';
  if (elapsed >= SOFT_MINUTES) return 'wrap-up';
  return 'free';
}

export function shouldWarn(): boolean {
  return getElapsedMinutes() >= WARN_MINUTES;
}

export function markSessionTaskDone(): void {
  const session = getSession();
  writeSession({ ...session, tasksCompleted: session.tasksCompleted + 1 });
}

export function closeSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // 忽略
  }
}
