import type { MicroTask } from '@/types';
import { taskPacks } from './index';

export function getAllTasks(): MicroTask[] {
  return taskPacks
    .flatMap((pack) => pack.tasks)
    .filter((task) => !task.debug);
}

export function getNextTask(completedIds: string[]): MicroTask | null {
  return (
    getAllTasks().find((task) => !completedIds.includes(task.id)) ?? null
  );
}

export function getRemainingCount(completedIds: string[]): number {
  return getAllTasks().filter((task) => !completedIds.includes(task.id))
    .length;
}

export function getTotalCount(): number {
  return getAllTasks().length;
}
