import type { IconName, MicroTask } from '@/types';
import { taskPacks } from './index';

export function getAllTasks(): MicroTask[] {
  return taskPacks
    .flatMap((pack) => pack.tasks)
    .filter((task) => !task.debug);
}

export function getTotalCount(): number {
  return getAllTasks().length;
}

const TAG_ICONS: Record<string, IconName> = {
  listening: 'sound-on',
  language: 'book',
  math: 'star',
  focus: 'circle',
  social: 'balloon',
};

/** 卡片与候选用它当脸：先取内容里的图形，识字类任务退到所属领域的图标 */
export function representativeIcon(task: MicroTask): IconName {
  for (const level of task.levels) {
    for (const step of level.steps) {
      const visual = step.visual?.[0]?.icon;
      if (visual) return visual;
      const option = step.options.find((item) => item.icon)?.icon;
      if (option) return option;
    }
  }
  return TAG_ICONS[task.tags.primary] ?? task.reward.icon;
}
