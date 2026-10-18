import placeholder from './packs/placeholder.json';
import { isMicroTask } from './schema';
import type { MicroTask } from '@/types';

const tasks: MicroTask[] = [placeholder].filter(isMicroTask);

export function getPlaceholderTask(): MicroTask {
  return tasks[0];
}
