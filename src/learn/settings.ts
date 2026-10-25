import type { Block } from './types';

/** 家长手里的四个旋钮：难度、题量、复习强度、题型开关 */
export type Level = 'easy' | 'normal';
export type Load = 'light' | 'normal';
export type ReviewIntensity = 'normal' | 'more';

export type KindSwitches = {
  /** 拼合题：声母与韵母两半都要对 */
  pyForm: boolean;
  /** 听音选形 */
  pyPick: boolean;
  /** 声调 */
  pyTone: boolean;
  /** 看字选图：可画的字才有 */
  charIcon: boolean;
};

export type Settings = {
  level: Level;
  load: Load;
  review: ReviewIntensity;
  kinds: KindSwitches;
};

export const DEFAULT_SETTINGS: Settings = {
  level: 'normal',
  load: 'normal',
  review: 'normal',
  kinds: { pyForm: true, pyPick: true, pyTone: true, charIcon: true },
};

/** 选项数：简单版少一个，孩子要权衡的东西少一半 */
export function optionCount(settings: Settings): number {
  return settings.level === 'easy' ? 3 : 4;
}

/** 三科的题量倍率：轻档只做标准的一半多一点 */
export function loadFactor(settings: Settings): number {
  return settings.load === 'light' ? 0.6 : 1;
}

export function scaleCount(count: number, settings: Settings): number {
  return Math.max(2, Math.round(count * loadFactor(settings)));
}

/** 拼音的三种题全关掉时保留听音选形，否则这一站是空的 */
export function kindsFor(settings: Settings, block: Block): KindSwitches {
  if (block !== 'pinyin') return settings.kinds;
  const { pyForm, pyPick, pyTone } = settings.kinds;
  if (pyForm || pyPick || pyTone) return settings.kinds;
  return { ...settings.kinds, pyPick: true };
}

/** 旧存档里没有这些字段：缺什么补什么，脏值退回默认 */
export function mergeSettings(raw: unknown): Settings {
  const base = DEFAULT_SETTINGS;
  if (!raw || typeof raw !== 'object') return base;
  const value = raw as Partial<Settings>;
  const kinds = (value.kinds ?? {}) as Partial<KindSwitches>;
  const pick = <T extends string>(actual: unknown, allowed: readonly T[], fallback: T): T =>
    allowed.includes(actual as T) ? (actual as T) : fallback;
  return {
    level: pick(value.level, ['easy', 'normal'] as const, base.level),
    load: pick(value.load, ['light', 'normal'] as const, base.load),
    review: pick(value.review, ['normal', 'more'] as const, base.review),
    kinds: {
      pyForm: typeof kinds.pyForm === 'boolean' ? kinds.pyForm : base.kinds.pyForm,
      pyPick: typeof kinds.pyPick === 'boolean' ? kinds.pyPick : base.kinds.pyPick,
      pyTone: typeof kinds.pyTone === 'boolean' ? kinds.pyTone : base.kinds.pyTone,
      charIcon: typeof kinds.charIcon === 'boolean' ? kinds.charIcon : base.kinds.charIcon,
    },
  };
}
