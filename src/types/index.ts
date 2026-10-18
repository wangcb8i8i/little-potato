export type AppView =
  | 'onboarding-parent'
  | 'onboarding-child'
  | 'home'
  | 'task'
  | 'parent';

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
  version: 1;
  onboarded: boolean;
  child: ChildProfile;
  settings: Settings;
  lastActiveDate: string | null;
  lastCompletedDate: string | null;
  todayDate: string;
  todayCompletedCount: number;
  completedTaskIds: string[];
  collectedRewardIds: string[];
  startedDate: string | null;
  completedDays: string[];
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
  steps: TaskStep[];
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
  schemaVersion: 1;
  exportedAt: string;
  progress: Progress;
};
