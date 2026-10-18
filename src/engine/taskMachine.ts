import type { MicroTask, TaskPhase, TaskStep } from '@/types';
import { isChoiceStep } from '@/types';

export type TaskEvent =
  | { type: 'START' }
  | { type: 'READY' }
  | { type: 'HELP' }
  | { type: 'SELECT'; optionId: string }
  | { type: 'PLACE'; cardId: string; binId: string }
  | { type: 'PICK'; cardId: string }
  | { type: 'PAIR'; leftId: string; rightId: string }
  | { type: 'NEXT' };

export type StepInput = {
  placements: Record<string, string>;
  order: string[];
  pairs: Record<string, string>;
};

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
  input: StepInput;
};

function emptyInput(): StepInput {
  return { placements: {}, order: [], pairs: {} };
}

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
    input: emptyInput(),
  };
}

function withWrong(state: TaskRunState, key: string): TaskRunState {
  return {
    ...state,
    wrongIds: [...state.wrongIds, key],
    retryCount: state.retryCount + 1,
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
      if (!isChoiceStep(step)) return state;
      if (state.wrongIds.includes(event.optionId)) return state;
      if (event.optionId === step.correctOptionId) {
        return { ...state, solved: true };
      }
      return withWrong(state, event.optionId);
    }

    case 'PLACE': {
      if (state.phase !== 'step' || state.solved) return state;
      const step = state.steps[state.stepIndex];
      if (step.kind !== 'classify') return state;
      const card = step.cards.find((item) => item.id === event.cardId);
      if (!card || state.input.placements[card.id]) return state;
      if (card.binId !== event.binId) {
        return withWrong(state, `${event.cardId}@${event.binId}`);
      }
      const placements = { ...state.input.placements, [card.id]: event.binId };
      const solved = step.cards.every((item) => placements[item.id] === item.binId);
      return { ...state, solved, input: { ...state.input, placements } };
    }

    case 'PICK': {
      if (state.phase !== 'step' || state.solved) return state;
      const step = state.steps[state.stepIndex];
      if (step.kind !== 'order') return state;
      const order = state.input.order;
      if (order[order.length - 1] === event.cardId) {
        return {
          ...state,
          input: { ...state.input, order: order.slice(0, -1) },
        };
      }
      if (order.includes(event.cardId)) return state;
      const expected = step.correctOrder[order.length];
      if (event.cardId !== expected) {
        return withWrong(state, event.cardId);
      }
      const next = [...order, event.cardId];
      return {
        ...state,
        solved: next.length === step.correctOrder.length,
        input: { ...state.input, order: next },
      };
    }

    case 'PAIR': {
      if (state.phase !== 'step' || state.solved) return state;
      const step = state.steps[state.stepIndex];
      if (step.kind !== 'pair') return state;
      if (state.input.pairs[event.leftId]) return state;
      const matched = Object.values(state.input.pairs);
      if (matched.includes(event.rightId)) return state;
      const pair = step.pairs.find((item) => item.leftId === event.leftId);
      if (!pair || pair.rightId !== event.rightId) {
        return withWrong(state, `${event.leftId}->${event.rightId}`);
      }
      const pairs = { ...state.input.pairs, [event.leftId]: event.rightId };
      return {
        ...state,
        solved: Object.keys(pairs).length === step.pairs.length,
        input: { ...state.input, pairs },
      };
    }

    case 'NEXT': {
      if (state.phase !== 'step' || !state.solved) return state;
      if (state.stepIndex >= state.steps.length - 1) {
        return { ...state, phase: 'complete', input: emptyInput() };
      }
      return {
        ...state,
        phase: 'step',
        stepIndex: state.stepIndex + 1,
        solved: false,
        wrongIds: [],
        input: emptyInput(),
      };
    }

    default:
      return state;
  }
}
