import type {
  AbilityTag,
  MicroTask,
  Option,
  Reward,
  TaskLevel,
  TaskPack,
  TaskStep,
  VisualGroup,
} from '@/types';

const abilityTags: AbilityTag[] = [
  'focus',
  'listening',
  'language',
  'math',
  'social',
];

function isAbilityTag(value: unknown): value is AbilityTag {
  return typeof value === 'string' && abilityTags.includes(value as AbilityTag);
}

function isOption(value: unknown): value is Option {
  if (!value || typeof value !== 'object') return false;
  const option = value as Partial<Option>;
  return typeof option.id === 'string' && typeof option.label === 'string';
}

function isVisualGroup(value: unknown): value is VisualGroup {
  if (!value || typeof value !== 'object') return false;
  const group = value as Partial<VisualGroup>;
  return (
    typeof group.icon === 'string' &&
    typeof group.count === 'number' &&
    group.count > 0 &&
    group.count <= 10
  );
}

function isReward(value: unknown): value is Reward {
  if (!value || typeof value !== 'object') return false;
  const reward = value as Partial<Reward>;
  return (
    typeof reward.id === 'string' &&
    typeof reward.name === 'string' &&
    (reward.type === 'sticker' || reward.type === 'badge')
  );
}

function isTaskStep(value: unknown): value is TaskStep {
  if (!value || typeof value !== 'object') return false;
  const step = value as Partial<TaskStep>;
  if (typeof step.id !== 'string' || typeof step.prompt !== 'string') return false;
  if (
    step.visualFlashSeconds !== undefined &&
    (typeof step.visualFlashSeconds !== 'number' || step.visualFlashSeconds <= 0)
  ) {
    return false;
  }
  if (
    !Array.isArray(step.options) ||
    step.options.length < 2 ||
    step.options.length > 4
  ) {
    return false;
  }
  if (!step.options.every(isOption)) return false;
  if (typeof step.correctOptionId !== 'string') return false;
  if (!step.options.some((option) => option.id === step.correctOptionId)) {
    return false;
  }
  if (step.visual !== undefined) {
    if (!Array.isArray(step.visual)) return false;
    if (!step.visual.every(isVisualGroup)) return false;
  }
  return (
    typeof step.feedbackCorrect === 'string' &&
    typeof step.feedbackRetry === 'string'
  );
}

function isTaskLevel(value: unknown, index: number): value is TaskLevel {
  if (!value || typeof value !== 'object') return false;
  const level = value as Partial<TaskLevel>;
  if (level.level !== index + 1) return false;
  if (!Array.isArray(level.steps)) return false;
  if (level.steps.length < 1 || level.steps.length > 4) return false;
  return level.steps.every(isTaskStep);
}

export function isMicroTask(value: unknown): value is MicroTask {
  if (!value || typeof value !== 'object') return false;
  const task = value as Partial<MicroTask>;
  if (typeof task.id !== 'string' || typeof task.packId !== 'string') return false;
  if (typeof task.title !== 'string' || typeof task.intro !== 'string') return false;
  if (typeof task.order !== 'number') return false;
  if (
    typeof task.estimatedSeconds !== 'number' ||
    task.estimatedSeconds < 60 ||
    task.estimatedSeconds > 240
  ) {
    return false;
  }
  if (!task.tags || !isAbilityTag(task.tags.primary)) return false;
  if (
    !Array.isArray(task.tags.secondary) ||
    task.tags.secondary.length > 2
  ) {
    return false;
  }
  if (!task.tags.secondary.every(isAbilityTag)) return false;
  if (task.tags.secondary.includes(task.tags.primary)) return false;
  if (
    !Array.isArray(task.levels) ||
    task.levels.length < 1 ||
    task.levels.length > 4
  ) {
    return false;
  }
  if (!task.levels.every((level, index) => isTaskLevel(level, index))) return false;
  if (task.kind !== undefined && task.kind !== 'literacy') return false;
  return isReward(task.reward);
}

export function isTaskPack(value: unknown): value is TaskPack {
  if (!value || typeof value !== 'object') return false;
  const pack = value as Partial<TaskPack>;
  return (
    typeof pack.id === 'string' &&
    typeof pack.title === 'string' &&
    typeof pack.order === 'number' &&
    Array.isArray(pack.tasks)
  );
}
