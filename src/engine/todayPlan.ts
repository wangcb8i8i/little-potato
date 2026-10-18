import type { MicroTask, Progress, TaskState, TodayPlan, Unit } from '@/types';
import { maxLevelOf, needsPractice } from './mastery';
import { currentUnit } from './units';

type Candidate = { id: string; dueAt: string | null; order: number };

function byDueThenOrder(a: Candidate, b: Candidate): number {
  if (a.dueAt !== b.dueAt) {
    if (a.dueAt === null) return 1;
    if (b.dueAt === null) return -1;
    return a.dueAt < b.dueAt ? -1 : 1;
  }
  return a.order - b.order;
}

function candidateOf(task: MicroTask, state: TaskState): Candidate {
  return { id: task.id, dueAt: state.dueAt, order: task.order };
}

/**
 * 今天这一页。当天内一旦生成就不重算——它是孩子心里的一个对象，
 * 刷新后三张卡片换了位置会让「我刚才看到的东西」变得不可理解。
 * 熟/新优先在当前单元内取；本单元的新任务用完才进入下一单元。
 */
export function planFor(
  progress: Progress,
  today: string,
  units: Unit[]
): TodayPlan {
  const existing = progress.todayPlan;
  if (existing && existing.date === today) return existing;

  const library = units.flatMap((unit) => unit.tasks);
  const unit = currentUnit(units, progress);
  const pool = unit ? unit.tasks : library;

  const practice: Candidate[] = [];
  const fresh: Candidate[] = [];

  for (const task of pool) {
    const state = progress.tasks[task.id];
    if (!state) {
      fresh.push({ id: task.id, dueAt: null, order: task.order });
      continue;
    }
    if (needsPractice(state, today, maxLevelOf(task))) {
      practice.push(candidateOf(task, state));
    }
  }

  const reviewable = new Map<string, Candidate>();
  for (const task of library) {
    const state = progress.tasks[task.id];
    if (!state) continue;
    if (state.graduatedAt || needsPractice(state, today, maxLevelOf(task))) {
      reviewable.set(task.id, candidateOf(task, state));
    }
  }

  practice.sort(byDueThenOrder);
  fresh.sort((a, b) => a.order - b.order);

  const familiarTaskId = practice[0]?.id ?? null;
  const newTaskId = fresh[0]?.id ?? null;
  const unitTaskIds = new Set(pool.map((task) => task.id));

  const choices = [...reviewable.values()]
    .filter((item) => item.id !== familiarTaskId && item.id !== newTaskId)
    .sort((a, b) => {
      const aInUnit = unitTaskIds.has(a.id) ? 0 : 1;
      const bInUnit = unitTaskIds.has(b.id) ? 0 : 1;
      if (aInUnit !== bInUnit) return aInUnit - bInUnit;
      return byDueThenOrder(a, b);
    })
    .slice(0, 3)
    .map((item) => item.id);

  const mode = familiarTaskId && newTaskId ? 'normal' : familiarTaskId || newTaskId ? 'thin' : 'free';

  return {
    date: today,
    mode,
    familiarTaskId,
    newTaskId,
    choices,
    chosenTaskId: null,
    completed: [],
  };
}

export function chosenTask(plan: TodayPlan, taskId: string): TodayPlan {
  if (!plan.choices.includes(taskId)) return plan;
  return { ...plan, chosenTaskId: taskId };
}

export function markDone(plan: TodayPlan, taskId: string): TodayPlan {
  if (plan.completed.includes(taskId)) return plan;
  return { ...plan, completed: [...plan.completed, taskId] };
}

/** 今天还能开始的卡片；槽位用完后回落到自选候补，避免“做完一件就无路可走” */
export function openTaskIds(plan: TodayPlan): string[] {
  const slots = [plan.familiarTaskId, plan.newTaskId, plan.chosenTaskId];
  const open = slots.filter(
    (id): id is string => id !== null && !plan.completed.includes(id)
  );
  if (open.length > 0) return open;
  return plan.choices.filter((id) => !plan.completed.includes(id));
}

export function nextTaskId(plan: TodayPlan): string | null {
  return openTaskIds(plan)[0] ?? null;
}
