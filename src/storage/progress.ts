import type { MicroTask, Progress, TaskState } from '@/types';
import { createTaskState, maxLevelOf, recordResult } from '@/engine/mastery';
import { markDone } from '@/engine/todayPlan';

const STORAGE_KEY = 'child-learning.progress.v2';
const LEGACY_KEY = 'child-learning.progress.v1';
const LEGACY_BACKUP_KEY = 'child-learning.progress.v1.backup';

type LegacyProgress = {
  version?: number;
  onboarded?: boolean;
  child?: { name?: string };
  settings?: Record<string, unknown>;
  startedDate?: string | null;
  completedTaskIds?: string[];
  completedDays?: string[];
  collectedRewardIds?: string[];
};

function createDefault(): Progress {
  return {
    version: 2,
    onboarded: false,
    child: { name: '小勇士' },
    settings: {
      muted: false,
      voiceUri: null,
      rate: 0.9,
      reducedMotion: false,
      reducedSound: false,
      highContrast: false,
      largeText: false,
    },
    startedDate: null,
    visitDates: [],
    tasks: {},
    todayPlan: null,
    collectedRewardIds: [],
  };
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

/** v1 里做过的任务 = 「档 1 已过」；其余记录无从还原，按默认值处理 */
function migrateFromV1(raw: LegacyProgress): Progress {
  const base = createDefault();
  const tasks: Record<string, TaskState> = {};
  for (const taskId of stringArray(raw.completedTaskIds)) {
    tasks[taskId] = { ...createTaskState(), passes: [2] };
  }
  return {
    ...base,
    onboarded: raw.onboarded === true,
    child: { name: typeof raw.child?.name === 'string' ? raw.child.name : base.child.name },
    settings: { ...base.settings, ...(raw.settings ?? {}) },
    startedDate: typeof raw.startedDate === 'string' ? raw.startedDate : null,
    visitDates: stringArray(raw.completedDays),
    tasks,
    collectedRewardIds: stringArray(raw.collectedRewardIds),
  };
}

function normalizeV2(raw: Partial<Progress>): Progress {
  const base = createDefault();
  const tasks: Record<string, TaskState> = {};
  if (raw.tasks && typeof raw.tasks === 'object') {
    for (const [taskId, value] of Object.entries(raw.tasks)) {
      const state = value as Partial<TaskState>;
      tasks[taskId] = {
        ...createTaskState(),
        ...state,
        passes: Array.isArray(state.passes) ? state.passes : [],
      };
    }
  }
  return {
    ...base,
    onboarded: raw.onboarded === true,
    child: { ...base.child, ...(raw.child ?? {}) },
    settings: { ...base.settings, ...(raw.settings ?? {}) },
    startedDate: typeof raw.startedDate === 'string' ? raw.startedDate : null,
    visitDates: stringArray(raw.visitDates),
    tasks,
    todayPlan: raw.todayPlan ?? null,
    collectedRewardIds: stringArray(raw.collectedRewardIds),
  };
}

export function normalizeProgress(raw: unknown): Progress {
  if (!raw || typeof raw !== 'object') return createDefault();
  const parsed = raw as Partial<Progress> & LegacyProgress;
  if (parsed.version === 2) return normalizeV2(parsed);
  if (parsed.version === 1) return migrateFromV1(parsed);
  return createDefault();
}

export function loadProgress(): Progress {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) return normalizeProgress(JSON.parse(stored));

    const legacy = localStorage.getItem(LEGACY_KEY);
    if (!legacy) return createDefault();

    localStorage.setItem(LEGACY_BACKUP_KEY, legacy);
    const migrated = normalizeProgress(JSON.parse(legacy));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    return migrated;
  } catch {
    return createDefault();
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // 存储不可用时静默失败，页面仍可继续使用
  }
}

export function resetLearningProgress(progress: Progress): Progress {
  return {
    ...progress,
    startedDate: null,
    visitDates: [],
    tasks: {},
    todayPlan: null,
    collectedRewardIds: [],
  };
}

export function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export type RoundSummary = {
  independent: boolean;
  helps: number;
};

export function commitTaskResult(
  progress: Progress,
  task: MicroTask,
  today: string,
  result: RoundSummary
): Progress {
  const state = progress.tasks[task.id] ?? createTaskState();
  const advanced = recordResult(state, {
    today,
    independent: result.independent,
    maxLevel: maxLevelOf(task),
  });
  const next = {
    ...advanced,
    helpCount: state.helpCount + result.helps,
  };

  const plan = progress.todayPlan;
  return {
    ...progress,
    startedDate: progress.startedDate ?? today,
    visitDates: progress.visitDates.includes(today)
      ? progress.visitDates
      : [...progress.visitDates, today],
    tasks: { ...progress.tasks, [task.id]: next },
    todayPlan: plan && plan.date === today ? markDone(plan, task.id) : plan,
    collectedRewardIds: progress.collectedRewardIds.includes(task.reward.id)
      ? progress.collectedRewardIds
      : [...progress.collectedRewardIds, task.reward.id],
  };
}
