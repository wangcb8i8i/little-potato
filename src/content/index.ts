import u1Ready from './packs/u1-ready.json';
import u2Bag from './packs/u2-bag.json';
import u3Quest from './packs/u3-quest.json';
import u4Road from './packs/u4-road.json';
import demoTypes from './packs/_demo-types.json';
import { isMicroTask, isUnit } from './schema';
import { validateLibrary, validateUnits } from './validate';
import type { Unit } from '@/types';

const rawUnits: unknown[] = [u1Ready, u2Bag, u3Quest, u4Road, demoTypes];

export const allUnits: Unit[] = rawUnits
  .filter(isUnit)
  .map((unit) => {
    const rawTasks = unit.tasks as unknown[];
    const tasks = rawTasks.filter(isMicroTask).sort((a, b) => a.order - b.order);
    if (tasks.length !== rawTasks.length) {
      const kept = new Set(tasks.map((task) => task.id));
      const dropped = rawTasks
        .map((task) => (task as { id?: unknown }).id)
        .filter((id): id is string => typeof id === 'string' && !kept.has(id));
      console.error('内容校验失败：有任务不符合 schema', unit.id, dropped);
    }
    return { ...unit, tasks };
  })
  .sort((a, b) => a.order - b.order);

/** 儿童课程使用的单元；开发样板单元不参与 */
export const units: Unit[] = allUnits.filter((unit) => !unit.debug);

const allTasks = allUnits.flatMap((unit) => unit.tasks);

export const contentIssues = validateLibrary(allTasks).filter(
  (issue) => issue.level === 'error'
);

const unitIssues = validateUnits(allUnits).filter(
  (issue) => issue.level === 'error'
);

if (contentIssues.length > 0) {
  console.error('内容规范违规：', contentIssues);
}

if (unitIssues.length > 0) {
  console.error('单元结构违规：', unitIssues);
}
