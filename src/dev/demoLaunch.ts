import type { MicroTask } from '@/types';
import { findTaskById } from '@/content/queue';

/** 仅开发环境：?task=demo-classify 直达样板，用来验证新题型 */
export function demoTask(): MicroTask | null {
  if (!import.meta.env.DEV) return null;
  const taskId = new URLSearchParams(window.location.search).get('task');
  if (!taskId) return null;
  return findTaskById(taskId) ?? null;
}
