import type { MicroTask, TaskPhase } from '@/types';

export type TaskEvent =
  | { type: 'START' }
  | { type: 'READY' }
  | { type: 'SELECT_CORRECT' }
  | { type: 'SELECT_WRONG' }
  | { type: 'NEXT' }
  | { type: 'RETRY' }
  | { type: 'FINISH' }
  | { type: 'COLLECT' };

export type TaskState = {
  task: MicroTask;
  phase: TaskPhase;
  stepIndex: number;
  retryCount: number;
  startedAt: number;
};

export function createInitialState(task: MicroTask): TaskState {
  return {
    task,
    phase: 'idle',
    stepIndex: 0,
    retryCount: 0,
    startedAt: 0,
  };
}

export function taskReducer(state: TaskState, event: TaskEvent): TaskState {
  switch (event.type) {
    case 'START':
      if (state.phase !== 'idle') return state;
      return { ...state, phase: 'intro', startedAt: Date.now() };

    case 'READY':
      if (state.phase !== 'intro') return state;
      return { ...state, phase: 'step' };

    case 'SELECT_CORRECT':
      if (state.phase !== 'step') return state;
      return { ...state, phase: 'feedback-correct' };

    case 'SELECT_WRONG':
      if (state.phase !== 'step') return state;
      return {
        ...state,
        phase: 'feedback-retry',
        retryCount: state.retryCount + 1,
      };

    case 'NEXT':
      if (state.phase !== 'feedback-correct') return state;
      if (state.stepIndex >= state.task.steps.length - 1) {
        return { ...state, phase: 'complete' };
      }
      return { ...state, phase: 'step', stepIndex: state.stepIndex + 1 };

    case 'RETRY':
      if (state.phase !== 'feedback-retry') return state;
      return { ...state, phase: 'step' };

    case 'FINISH':
      if (state.phase !== 'complete') return state;
      return { ...state, phase: 'reward' };

    case 'COLLECT':
      if (state.phase !== 'reward') return state;
      return { ...state, phase: 'done' };

    default:
      return state;
  }
}
