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
  | 'balloon';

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

export type TaskStep = {
  id: string;
  prompt: string;
  visual?: VisualGroup[];
  /** 记忆式：图只显示这么久（秒），然后消失；然后才开口念题干 */
  visualFlashSeconds?: number;
  options: Option[];
  correctOptionId: string;
  feedbackCorrect: string;
  feedbackRetry: string;
};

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

export type TaskPack = {
  id: string;
  title: string;
  order: number;
  tasks: MicroTask[];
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
