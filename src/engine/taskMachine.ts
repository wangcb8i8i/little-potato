import type { MicroTask, TaskPhase, TaskStep } from '@/types';

export type TaskEvent =
  | { type: 'START' }
  | { type: 'READY' }
  | { type: 'HELP' }
  | { type: 'SELECT'; optionId: string }
  | { type: 'NEXT' };

export type TaskRunState = {
  task: MicroTask;
  level: number;
  steps: TaskStep[];
  phase: TaskPhase;
  stepIndex: number;
  solved: boolean;
  wrongIds: string[];
  retryCount: number;
  helpCount: number;
  startedAt: number;
};

function levelSteps(task: MicroTask, level: number): TaskStep[] {
  const found = task.levels.find((item) => item.level === level);
  return found?.steps ?? task.levels[0].steps;
}

export function createInitialState(
  task: MicroTask,
  level: number = 1
): TaskRunState {
  const safeLevel = task.levels.some((item) => item.level === level) ? level : 1;
  return {
    task,
    level: safeLevel,
    steps: levelSteps(task, safeLevel),
    phase: 'idle',
    stepIndex: 0,
    solved: false,
    wrongIds: [],
    retryCount: 0,
    helpCount: 0,
    startedAt: 0,
  };
}

export function taskReducer(
  state: TaskRunState,
  event: TaskEvent
): TaskRunState {
  switch (event.type) {
    case 'START':
      if (state.phase !== 'idle') return state;
      return { ...state, phase: 'intro', startedAt: Date.now() };

    case 'READY':
      if (state.phase !== 'intro') return state;
      return { ...state, phase: 'step' };

    case 'HELP':
      if (state.phase !== 'step') return state;
      return { ...state, helpCount: state.helpCount + 1 };

    case 'SELECT': {
      if (state.phase !== 'step' || state.solved) return state;
      const step = state.steps[state.stepIndex];
      if (state.wrongIds.includes(event.optionId)) return state;
      if (event.optionId === step.correctOptionId) {
        return { ...state, solved: true };
      }
      return {
        ...state,
        wrongIds: [...state.wrongIds, event.optionId],
        retryCount: state.retryCount + 1,
      };
    }

    case 'NEXT': {
      if (state.phase !== 'step' || !state.solved) return state;
      if (state.stepIndex >= state.steps.length - 1) {
        return { ...state, phase: 'complete' };
      }
      return {
        ...state,
        phase: 'step',
        stepIndex: state.stepIndex + 1,
        solved: false,
        wrongIds: [],
      };
    }

    default:
      return state;
  }
}
