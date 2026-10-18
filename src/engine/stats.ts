import type {
  AbilityStat,
  AbilityTag,
  Progress,
  StatsSummary,
} from '@/types';
import { getAllTasks } from '@/content/queue';

const labels: Record<AbilityTag, string> = {
  focus: '专注',
  listening: '倾听',
  language: '语言',
  math: '数学',
  social: '社会',
};

const abilityOrder: AbilityTag[] = [
  'focus',
  'listening',
  'language',
  'math',
  'social',
];

export function getStats(progress: Progress): StatsSummary {
  const tasks = getAllTasks();
  const completed = new Set(progress.completedTaskIds);

  const abilities: AbilityStat[] = abilityOrder.map((tag) => {
    const related = tasks.filter(
      (task) => task.tags.primary === tag || task.tags.secondary.includes(tag)
    );
    return {
      tag,
      label: labels[tag],
      completed: related.filter((task) => completed.has(task.id)).length,
      total: related.length,
    };
  });

  return {
    completedDays: progress.completedDays.length,
    totalCompleted: tasks.filter((task) => completed.has(task.id)).length,
    remaining: tasks.filter((task) => !completed.has(task.id)).length,
    abilities,
  };
}
