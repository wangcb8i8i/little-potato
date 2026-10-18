import schoolReady from './packs/school-ready.json';
import packBag from './packs/pack-bag.json';
import warriorQuest from './packs/warrior-quest.json';
import demoTypes from './packs/_demo-types.json';
import { isMicroTask, isTaskPack } from './schema';
import { validateLibrary } from './validate';
import type { TaskPack } from '@/types';

const rawPacks: unknown[] = [schoolReady, packBag, warriorQuest, demoTypes];

export const taskPacks: TaskPack[] = rawPacks
  .filter(isTaskPack)
  .map((pack) => {
    const rawTasks = pack.tasks as unknown[];
    const tasks = rawTasks.filter(isMicroTask).sort((a, b) => a.order - b.order);
    if (tasks.length !== rawTasks.length) {
      const kept = new Set(tasks.map((task) => task.id));
      const dropped = rawTasks
        .map((task) => (task as { id?: unknown }).id)
        .filter((id): id is string => typeof id === 'string' && !kept.has(id));
      console.error('内容校验失败：有任务不符合 schema', pack.id, dropped);
    }
    return { ...pack, tasks };
  })
  .sort((a, b) => a.order - b.order);

export const contentIssues = validateLibrary(
  taskPacks.flatMap((pack) => pack.tasks)
).filter((issue) => issue.level === 'error');

if (contentIssues.length > 0) {
  console.error('内容规范违规：', contentIssues);
}
