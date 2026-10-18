export type AppView =
  | 'onboarding-parent'
  | 'onboarding-child'
  | 'home'
  | 'task-placeholder'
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
  completedTaskIds: string[];
};
