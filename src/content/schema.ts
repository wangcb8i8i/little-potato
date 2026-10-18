import type {
  AbilityTag,
  MicroTask,
  Option,
  Reward,
  TaskLevel,
  Unit,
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

function isItem(value: unknown): value is { id: string; label: string; icon?: string } {
  if (!value || typeof value !== 'object') return false;
  const item = value as { id?: unknown; label?: unknown; icon?: unknown };
  return (
    typeof item.id === 'string' &&
    typeof item.label === 'string' &&
    (item.icon === undefined || typeof item.icon === 'string')
  );
}

function hasStepBase(step: Record<string, unknown>): boolean {
  if (typeof step.id !== 'string' || typeof step.prompt !== 'string') return false;
  if (typeof step.feedbackCorrect !== 'string') return false;
  if (typeof step.feedbackRetry !== 'string') return false;
  if (
    step.visualFlashSeconds !== undefined &&
    (typeof step.visualFlashSeconds !== 'number' || step.visualFlashSeconds <= 0)
  ) {
    return false;
  }
  if (step.visual !== undefined) {
    if (!Array.isArray(step.visual)) return false;
    if (!step.visual.every(isVisualGroup)) return false;
  }
  return true;
}

function isChoiceStepShape(step: Record<string, unknown>): boolean {
  if (!Array.isArray(step.options)) return false;
  if (step.options.length < 2 || step.options.length > 4) return false;
  if (!step.options.every(isOption)) return false;
  if (typeof step.correctOptionId !== 'string') return false;
  return step.options.some(
    (option) => (option as Option).id === step.correctOptionId
  );
}

function isClassifyStepShape(step: Record<string, unknown>): boolean {
  if (!Array.isArray(step.bins) || step.bins.length !== 2) return false;
  if (!step.bins.every(isItem)) return false;
  if (!Array.isArray(step.cards)) return false;
  if (step.cards.length < 2 || step.cards.length > 8) return false;
  if (!step.cards.every(isItem)) return false;
  const binIds = new Set(
    step.bins.map((bin) => (bin as { id: string }).id)
  );
  const used = new Set<string>();
  for (const card of step.cards) {
    const binId = (card as { binId?: unknown }).binId;
    if (typeof binId !== 'string' || !binIds.has(binId)) return false;
    used.add(binId);
  }
  return used.size === binIds.size;
}

function isOrderStepShape(step: Record<string, unknown>): boolean {
  if (!Array.isArray(step.cards)) return false;
  if (step.cards.length < 3 || step.cards.length > 5) return false;
  if (!step.cards.every(isItem)) return false;
  if (!Array.isArray(step.correctOrder)) return false;
  if (step.correctOrder.length !== step.cards.length) return false;
  const cardIds = step.cards.map((card) => (card as { id: string }).id);
  const order = step.correctOrder as unknown[];
  if (!order.every((id): id is string => typeof id === 'string')) return false;
  if (new Set(order).size !== order.length) return false;
  return order.every((id) => cardIds.includes(id));
}

function isPairStepShape(step: Record<string, unknown>): boolean {
  if (!Array.isArray(step.left) || !Array.isArray(step.right)) return false;
  if (step.left.length < 2 || step.left.length > 4) return false;
  if (step.right.length !== step.left.length) return false;
  if (!step.left.every(isItem) || !step.right.every(isItem)) return false;
  if (!Array.isArray(step.pairs)) return false;
  if (step.pairs.length !== step.left.length) return false;
  const leftIds = step.left.map((item) => (item as { id: string }).id);
  const rightIds = step.right.map((item) => (item as { id: string }).id);
  const usedLeft = new Set<string>();
  const usedRight = new Set<string>();
  for (const pair of step.pairs) {
    const { leftId, rightId } = pair as { leftId?: unknown; rightId?: unknown };
    if (typeof leftId !== 'string' || typeof rightId !== 'string') return false;
    if (!leftIds.includes(leftId) || !rightIds.includes(rightId)) return false;
    if (usedLeft.has(leftId) || usedRight.has(rightId)) return false;
    usedLeft.add(leftId);
    usedRight.add(rightId);
  }
  return usedLeft.size === leftIds.length && usedRight.size === rightIds.length;
}

function isTaskStep(value: unknown): value is TaskStep {
  if (!value || typeof value !== 'object') return false;
  const step = value as Record<string, unknown>;
  if (!hasStepBase(step)) return false;
  const kind = step.kind;
  if (kind === undefined || kind === 'choice') return isChoiceStepShape(step);
  if (kind === 'classify') return isClassifyStepShape(step);
  if (kind === 'order') return isOrderStepShape(step);
  if (kind === 'pair') return isPairStepShape(step);
  return false;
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

export function isUnit(value: unknown): value is Unit {
  if (!value || typeof value !== 'object') return false;
  const unit = value as Partial<Unit>;
  return (
    typeof unit.id === 'string' &&
    typeof unit.title === 'string' &&
    typeof unit.order === 'number' &&
    typeof unit.goalChild === 'string' &&
    unit.goalChild.trim().length > 0 &&
    typeof unit.goalParent === 'string' &&
    unit.goalParent.trim().length > 0 &&
    (unit.debug === undefined || typeof unit.debug === 'boolean') &&
    Array.isArray(unit.tasks)
  );
}
