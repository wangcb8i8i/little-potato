import { buildSession } from './quiz';
import { DEFAULT_SETTINGS, type Settings } from './settings';
import type { Attempts, Block, Question } from './types';

/** 三段的固定顺序与各自的场地名：开场地图、过场字幕、顶栏都从这里取 */
export const SEGMENTS = [
  { key: 'math', label: '口算', place: '数轴路' },
  { key: 'pinyin', label: '拼音', place: '拼合轨道' },
  { key: 'char', label: '识字', place: '草地' },
] as const;

export type SegmentIndex = 0 | 1 | 2;

export type PlayScreen =
  | { kind: 'intro' }
  | { kind: 'transfer'; to: 1 | 2 }
  | {
      kind: 'question';
      q: Question;
      seg: SegmentIndex;
      /** 段内第几道「要判对错」的题，从 0 起；认一认的卡片不计 */
      seq: number;
      /** 段内要判对错的题总数 */
      segTotal: number;
    };

/** 认一认的示范卡：不判对错、不计进度 */
export function isTeach(q: Question): q is Extract<Question, { kind: 'py-teach' | 'char-teach' }> {
  return q.kind === 'py-teach' || q.kind === 'char-teach';
}

function segmentOf(q: Question): SegmentIndex {
  return q.block === 'math' ? 0 : q.block === 'pinyin' ? 1 : 2;
}

/**
 * 把一次课的题目排成一条屏幕序列：开场 → 三段的题目 → 段与段之间的过场。
 * 结束页不在这里——它是 DonePage，长得就是那片开满花的草地。
 * 某种语言的题一道都没有时，那一段连过场一起省掉，不留空站。
 * 只做一站时（only）不排开场与过场：进来就是这一站的题。
 */
export function buildScreens(
  n: number,
  missed: string[] = [],
  only?: Block,
  settings: Settings = DEFAULT_SETTINGS,
  salt = 1,
): PlayScreen[] {
  const attempts: Attempts = { math: 1, pinyin: 1, char: 1 };
  if (only) attempts[only] = salt;
  const questions = buildSession(n, missed, settings, attempts);

  const bySeg: Question[][] = [[], [], []];
  for (const q of questions) {
    const seg = segmentOf(q);
    if (only && SEGMENTS[seg].key !== only) continue;
    bySeg[seg].push(q);
  }

  const screens: PlayScreen[] = only ? [] : [{ kind: 'intro' }];
  let placed = 0;

  bySeg.forEach((list, seg) => {
    if (!list.length) return;
    if (placed > 0) screens.push({ kind: 'transfer', to: placed as 1 | 2 });
    const judged = list.filter((q) => !isTeach(q));
    let seq = 0;
    for (const q of list) {
      // 认一认的卡片停在当格，不推进圆点
      screens.push({ kind: 'question', q, seg: seg as SegmentIndex, seq, segTotal: judged.length });
      if (!isTeach(q)) seq += 1;
    }
    placed += 1;
  });

  return screens;
}

/** 顶栏要的三段进度：每段总共几道判分题 */
export function segmentTotals(screens: PlayScreen[]): number[] {
  const totals = [0, 0, 0];
  for (const s of screens) {
    if (s.kind === 'question') totals[s.seg] = Math.max(totals[s.seg], s.segTotal);
  }
  return totals;
}
