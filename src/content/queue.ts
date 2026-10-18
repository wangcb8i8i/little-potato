import type { IconName, MicroTask, TaskStep } from '@/types';
import { isChoiceStep } from '@/types';
import { allUnits, units } from './index';

export function getAllTasks(): MicroTask[] {
  return units
    .flatMap((unit) => unit.tasks)
    .filter((task) => !task.debug);
}

export function getTotalCount(): number {
  return getAllTasks().length;
}

/** 开发样板用：包含 debug 任务 */
export function findTaskById(taskId: string): MicroTask | undefined {
  return allUnits.flatMap((unit) => unit.tasks).find((task) => task.id === taskId);
}

const TAG_ICONS: Record<string, IconName> = {
  listening: 'sound-on',
  language: 'book',
  math: 'star',
  focus: 'circle',
  social: 'balloon',
};

function stepIcons(step: TaskStep): IconName[] {
  if (isChoiceStep(step)) {
    return step.options
      .map((option) => option.icon)
      .filter((icon): icon is IconName => Boolean(icon));
  }
  if (step.kind === 'classify') {
    return [...step.bins, ...step.cards]
      .map((item) => item.icon)
      .filter((icon): icon is IconName => Boolean(icon));
  }
  if (step.kind === 'order') {
    return step.cards
      .map((card) => card.icon)
      .filter((icon): icon is IconName => Boolean(icon));
  }
  return [...step.left, ...step.right]
    .map((item) => item.icon)
    .filter((icon): icon is IconName => Boolean(icon));
}

/** 卡片与候选用它当脸：先取内容里的图形，识字类任务退到所属领域的图标 */
export function representativeIcon(task: MicroTask): IconName {
  for (const level of task.levels) {
    for (const step of level.steps) {
      const visual = step.visual?.[0]?.icon;
      if (visual) return visual;
      const icon = stepIcons(step)[0];
      if (icon) return icon;
    }
  }
  return TAG_ICONS[task.tags.primary] ?? task.reward.icon;
}
