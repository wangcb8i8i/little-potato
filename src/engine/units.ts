import type { Progress, Unit } from '@/types';

/** 第一个还有未毕业任务的单元；空单元跳过 */
export function currentUnit(units: Unit[], progress: Progress): Unit | null {
  for (const unit of units) {
    if (unit.tasks.length === 0) continue;
    const open = unit.tasks.some((task) => !progress.tasks[task.id]?.graduatedAt);
    if (open) return unit;
  }
  return null;
}

export type UnitProgress = {
  unit: Unit;
  done: number;
  total: number;
};

export function unitProgress(
  units: Unit[],
  progress: Progress
): UnitProgress | null {
  const unit = currentUnit(units, progress);
  if (!unit) return null;
  const done = unit.tasks.filter((task) => Boolean(progress.tasks[task.id])).length;
  return { unit, done, total: unit.tasks.length };
}
