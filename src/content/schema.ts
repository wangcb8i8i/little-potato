import type { MicroTask } from '@/types';

export function isMicroTask(value: unknown): value is MicroTask {
  if (!value || typeof value !== 'object') return false;
  const task = value as Partial<MicroTask>;
  return (
    typeof task.id === 'string' &&
    typeof task.packId === 'string' &&
    typeof task.title === 'string' &&
    typeof task.intro === 'string' &&
    Array.isArray(task.steps) &&
    task.steps.length > 0 &&
    typeof task.reward === 'object' &&
    task.reward !== null
  );
}
