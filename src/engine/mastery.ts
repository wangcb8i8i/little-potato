import type { MicroTask, TaskState } from '@/types';

/** 升档所需：同一档跨天独立做对 2 次 */
export const PASSES_TO_ADVANCE = 2;

/** 连续未独立通过 2 次则降档 */
export const FAILS_TO_STEP_BACK = 2;

/** 复习间隔（天），按当前档位取值 */
const REVIEW_INTERVALS = [1, 3, 7, 14];

const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(key: string, days: number): string {
  const date = new Date(toDate(key).getTime() + days * DAY_MS);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function maxLevelOf(task: MicroTask): number {
  const levels = (task as { levels?: unknown[] }).levels;
  return Array.isArray(levels) && levels.length > 0 ? levels.length : 1;
}

export function createTaskState(): TaskState {
  return {
    level: 1,
    passes: [],
    fails: 0,
    dueAt: null,
    lastSeenDate: null,
    helpCount: 0,
    graduatedAt: null,
  };
}

function passesAt(state: TaskState, level: number): number {
  return state.passes[level - 1] ?? 0;
}

export function intervalFor(level: number): number {
  const index = Math.min(Math.max(level, 1), REVIEW_INTERVALS.length) - 1;
  return REVIEW_INTERVALS[index];
}

/** 已到复习日（从未排期的不算到期） */
export function isDue(state: TaskState, today: string): boolean {
  return state.dueAt !== null && state.dueAt <= today;
}

/**
 * 有记录、未毕业，且「当前档还没做满」或「已到期」。
 * 新任务（无记录）不属于此列，由调用方单独处理。
 */
export function needsPractice(
  state: TaskState,
  today: string,
  maxLevel: number
): boolean {
  if (state.graduatedAt) return false;
  if (isDue(state, today)) return true;
  /** 还有更高的档没走：内容扩档后，老进度必须能重新回到池子里 */
  if (state.level < maxLevel) return true;
  return passesAt(state, state.level) < PASSES_TO_ADVANCE;
}

export type RoundResult = {
  today: string;
  /** 未按「再听一遍」且第一次就点对 */
  independent: boolean;
  maxLevel: number;
};

export function recordResult(state: TaskState, round: RoundResult): TaskState {
  const { today, independent, maxLevel } = round;
  const crossDay = state.lastSeenDate !== today;

  if (!independent) {
    const fails = state.fails + 1;
    if (fails < FAILS_TO_STEP_BACK || state.level <= 1) {
      return { ...state, fails, dueAt: addDays(today, 1), lastSeenDate: today };
    }
    const level = state.level - 1;
    const passes = [...state.passes];
    passes[level - 1] = 0;
    return {
      ...state,
      level,
      passes,
      fails: 0,
      dueAt: addDays(today, intervalFor(level)),
      lastSeenDate: today,
      graduatedAt: null,
    };
  }

  const passes = [...state.passes];
  if (crossDay) {
    passes[state.level - 1] = Math.min(
      passesAt(state, state.level) + 1,
      PASSES_TO_ADVANCE
    );
  }

  const advanced = passesAt({ ...state, passes }, state.level) >= PASSES_TO_ADVANCE;

  if (!advanced) {
    return {
      ...state,
      passes,
      fails: 0,
      dueAt: addDays(today, 1),
      lastSeenDate: today,
    };
  }

  if (state.level < maxLevel) {
    const level = state.level + 1;
    return {
      ...state,
      level,
      passes,
      fails: 0,
      dueAt: addDays(today, intervalFor(level)),
      lastSeenDate: today,
    };
  }

  return {
    ...state,
    passes,
    fails: 0,
    dueAt: null,
    lastSeenDate: today,
    graduatedAt: today,
  };
}
