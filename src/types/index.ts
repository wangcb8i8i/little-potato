export type AppView =
  | 'onboarding-parent'
  | 'onboarding-child'
  | 'home'
  | 'task'
  | 'parent-placeholder';

export type BuddyMood = 'neutral' | 'happy' | 'encouraging';

export type ChildProfile = {
  name: string;
};

export type Settings = {
  muted: boolean;
  voiceUri: string | null;
  rate: number;
};

export type Progress = {
  version: 1;
  onboarded: boolean;
  child: ChildProfile;
  settings: Settings;
  lastActiveDate: string | null;
  lastCompletedDate: string | null;
  completedTaskIds: string[];
  collectedRewardIds: string[];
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
  | 'sticker';

export type Option = {
  id: string;
  label: string;
  icon: IconName;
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
  options: Option[];
  correctOptionId: string;
  feedbackCorrect: string;
  feedbackRetry: string;
};

export type MicroTask = {
  id: string;
  packId: string;
  title: string;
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

export type TaskPhase =
  | 'idle'
  | 'intro'
  | 'step'
  | 'feedback-correct'
  | 'feedback-retry'
  | 'complete'
  | 'reward'
  | 'done';
