import schoolReady from './packs/school-ready.json';
import packBag from './packs/pack-bag.json';
import warriorQuest from './packs/warrior-quest.json';
import { isMicroTask, isTaskPack } from './schema';
import type { TaskPack } from '@/types';

const rawPacks = [schoolReady, packBag, warriorQuest];

export const taskPacks: TaskPack[] = rawPacks
  .filter(isTaskPack)
  .map((pack) => {
    const tasks = pack.tasks
      .filter(isMicroTask)
      .sort((a, b) => a.order - b.order);
    if (tasks.length !== pack.tasks.length) {
      console.error('内容校验失败：有任务不符合 schema', pack.id);
    }
    return { ...pack, tasks };
  })
  .sort((a, b) => a.order - b.order);
