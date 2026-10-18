export type AppView =
  | 'onboarding-parent'
  | 'onboarding-child'
  | 'home'
  | 'task'
  | 'parent'
  | 'finish'
  | 'wrapup'
  | 'album';

export type BuddyMood = 'neutral' | 'happy' | 'encouraging';

export type ChildProfile = {
  name: string;
};

export type Settings = {
  muted: boolean;
  voiceUri: string | null;
  rate: number;
  reducedMotion: boolean;
  reducedSound: boolean;
  highContrast: boolean;
  largeText: boolean;
};

export type Progress = {
  version: 2;
  onboarded: boolean;
  child: ChildProfile;
  settings: Settings;
  startedDate: string | null;
  visitDates: string[];
  tasks: Record<string, TaskState>;
  todayPlan: TodayPlan | null;
  collectedRewardIds: string[];
};

export type TaskState = {
  level: number;
  passes: number[];
  fails: number;
  dueAt: string | null;
  lastSeenDate: string | null;
  helpCount: number;
  graduatedAt: string | null;
};

export type PlanMode = 'normal' | 'thin' | 'free';

export type TodayPlan = {
  date: string;
  mode: PlanMode;
  familiarTaskId: string | null;
  newTaskId: string | null;
  choices: string[];
  chosenTaskId: string | null;
  completed: string[];
};

export type AbilityTag = 'focus' | 'listening' | 'language' | 'math' | 'social';

export type IconName =
  | 'play'
  | 'home'
  | 'sound-on'
  | 'sound-off'
  | 'parent'
  | 'back'
  | 'circle'
  | 'star'
  | 'square'
  | 'sticker'
  | 'bag'
  | 'bottle'
  | 'apple'
  | 'hat'
  | 'book'
  | 'pencil'
  | 'ball'
  | 'cup'
  | 'door'
  | 'up'
  | 'down'
  | 'balloon'
  | 'cat'
  | 'dog'
  | 'bird'
  | 'fish'
  | 'rabbit'
  | 'bear'
  | 'bread'
  | 'milk'
  | 'egg'
  | 'carrot'
  | 'cookie'
  | 'ruler'
  | 'eraser'
  | 'crayon'
  | 'scissors'
  | 'notebook'
  | 'triangle'
  | 'rectangle'
  | 'diamond'
  | 'heart'
  | 'oval'
  | 'hexagon'
  | 'clock'
  | 'shoe'
  | 'umbrella'
  | 'bus'
  | 'sun'
  | 'cloud'
  | 'tree'
  | 'leaf'
  | 'face-happy'
  | 'face-sad'
  | 'face-angry';

export type Option = {
  id: string;
  label: string;
  icon?: IconName;
};

export type Reward = {
  type: 'sticker' | 'badge';
  id: string;
  name: string;
  icon: IconName;
};

export type StepBase = {
  id: string;
  prompt: string;
  visual?: VisualGroup[];
  /** 记忆式：图只显示这么久（秒），然后消失；然后才开口念题干 */
  visualFlashSeconds?: number;
  feedbackCorrect: string;
  feedbackRetry: string;
};

export type ChoiceStep = StepBase & {
  kind?: 'choice';
  options: Option[];
  correctOptionId: string;
};

export type ClassifyBin = {
  id: string;
  label: string;
  icon?: IconName;
};

export type ClassifyCard = {
  id: string;
  label: string;
  icon?: IconName;
};

export type ClassifyStep = StepBase & {
  kind: 'classify';
  bins: ClassifyBin[];
  cards: (ClassifyCard & { binId: string })[];
};

export type OrderCard = {
  id: string;
  label: string;
  icon?: IconName;
};

export type OrderStep = StepBase & {
  kind: 'order';
  cards: OrderCard[];
  correctOrder: string[];
};

export type PairItem = {
  id: string;
  label: string;
  icon?: IconName;
};

export type PairStep = StepBase & {
  kind: 'pair';
  left: PairItem[];
  right: PairItem[];
  pairs: { leftId: string; rightId: string }[];
};

export type TaskStep = ChoiceStep | ClassifyStep | OrderStep | PairStep;

export function isChoiceStep(step: TaskStep): step is ChoiceStep {
  return step.kind === undefined || step.kind === 'choice';
}

export type VisualGroup = {
  icon: IconName;
  count: number;
  label?: string;
};

export type TaskLevel = {
  level: number;
  steps: TaskStep[];
};

export type MicroTask = {
  id: string;
  packId: string;
  title: string;
  order: number;
  intro: string;
  estimatedSeconds: number;
  tags: {
    primary: AbilityTag;
    secondary: AbilityTag[];
  };
  /** 2–4 档；同一知识点，不同要求。档 1 为点名式 */
  levels: TaskLevel[];
  /** 识字/字母类任务：选项与题干允许纯文字 */
  kind?: 'literacy';
  reward: Reward;
  debug?: boolean;
};

export type Unit = {
  id: string;
  title: string;
  order: number;
  /** 给孩子听的一句话 */
  goalChild: string;
  /** 给家长看的一句话 */
  goalParent: string;
  tasks: MicroTask[];
  /** 开发样板单元：不进儿童队列，也不参与课程推进 */
  debug?: boolean;
};

export type TaskPhase =
  | 'idle'
  | 'intro'
  | 'step'
  | 'feedback-correct'
  | 'feedback-retry'
  | 'complete'
  | 'reward'
  | 'done';

export type AbilityStat = {
  tag: AbilityTag;
  label: string;
  completed: number;
  total: number;
};

export type StatsSummary = {
  completedDays: number;
  totalCompleted: number;
  remaining: number;
  abilities: AbilityStat[];
};

export type ExportFile = {
  app: 'child-learning';
  schemaVersion: 2;
  exportedAt: string;
  progress: Progress;
};
