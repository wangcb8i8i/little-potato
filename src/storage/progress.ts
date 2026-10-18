import type { Progress } from '@/types';

const STORAGE_KEY = 'child-learning.progress.v1';

function createDefault(): Progress {
  return {
    version: 1,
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
    lastActiveDate: null,
    lastCompletedDate: null,
    todayDate: '',
    todayCompletedCount: 0,
    completedTaskIds: [],
    collectedRewardIds: [],
    startedDate: null,
    completedDays: [],
  };
}

export function normalizeProgress(raw: unknown): Progress {
  const fallback = createDefault();
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<Progress>;
  if (parsed.version !== 1) return fallback;
  return {
    ...fallback,
    ...parsed,
    child: { ...fallback.child, ...parsed.child },
    settings: { ...fallback.settings, ...parsed.settings },
    completedTaskIds: Array.isArray(parsed.completedTaskIds)
      ? parsed.completedTaskIds
      : [],
    collectedRewardIds: Array.isArray(parsed.collectedRewardIds)
      ? parsed.collectedRewardIds
      : [],
    completedDays: Array.isArray(parsed.completedDays)
      ? parsed.completedDays
      : [],
    startedDate:
      typeof parsed.startedDate === 'string' ? parsed.startedDate : null,
    todayDate: typeof parsed.todayDate === 'string' ? parsed.todayDate : '',
    todayCompletedCount:
      typeof parsed.todayCompletedCount === 'number'
        ? parsed.todayCompletedCount
        : 0,
  };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefault();
    return normalizeProgress(JSON.parse(raw));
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

export function resetProgress(): Progress {
  const fresh = createDefault();
  saveProgress(fresh);
  return fresh;
}

export function resetLearningProgress(progress: Progress): Progress {
  return {
    ...progress,
    lastCompletedDate: null,
    todayDate: '',
    todayCompletedCount: 0,
    completedTaskIds: [],
    collectedRewardIds: [],
    completedDays: [],
  };
}

export function todayKey(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function markTaskCompleted(
  progress: Progress,
  taskId: string,
  rewardId: string
): Progress {
  const today = todayKey();
  const isSameDay = progress.todayDate === today;
  return {
    ...progress,
    startedDate: progress.startedDate ?? today,
    lastCompletedDate: today,
    todayDate: today,
    todayCompletedCount: isSameDay ? progress.todayCompletedCount + 1 : 1,
    completedTaskIds: progress.completedTaskIds.includes(taskId)
      ? progress.completedTaskIds
      : [...progress.completedTaskIds, taskId],
    collectedRewardIds: progress.collectedRewardIds.includes(rewardId)
      ? progress.collectedRewardIds
      : [...progress.collectedRewardIds, rewardId],
    completedDays: progress.completedDays.includes(today)
      ? progress.completedDays
      : [...progress.completedDays, today],
  };
}
