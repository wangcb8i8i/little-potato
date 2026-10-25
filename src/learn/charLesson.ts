/**
 * 识字仓出题。
 *
 * 不能写字，所以「产出」只能落在三种动作上：
 *   听音找字（从这一关的一批字里找出那一个）
 *   部件组字（两块合起来是哪个字）
 *   归族（哪些字带这个偏旁——多选，少选一个都算错）
 * 这三种都不是「四个选项里挑一个」：候选是整关的字，干扰项来自同族，
 * 而且「归族」要求把孩子认为对的全部点出来。
 */
import charLevelsJson from './data/charLevels.json';
import composeJson from './data/compose.json';
import charsJson from './data/chars.json';
import { rng, type Item, type Plan, type Screen } from './lesson';
import { pickTargets, unitKey } from './progress';
import type { Book } from './progress';
import type { TeachCard } from './levels/pinyin';

export type CharLevel = {
  id: string;
  bank: 'char';
  title: string;
  goal: string;
  chars: string[];
  radical?: string;
  radicalName?: string | null;
  practice: number;
};

export type CharEntry = { ch: string; py: string; speak: string; parts: string[]; solid?: boolean };

export const CHAR_LEVELS: CharLevel[] = charLevelsJson as CharLevel[];
export const CHAR_BY_CH = new Map((charsJson as CharEntry[]).map((c) => [c.ch, c]));
const ALL_CHARS = (charsJson as CharEntry[]).map((c) => c.ch);

const COMPOSE = composeJson as { ch: string; parts: string[]; kind: string }[];
const COMPOSE_BY_RESULT = new Map(COMPOSE.map((c) => [c.ch, c]));

function shuffled<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 教：每张卡一个字。有部件的讲部件，独体的讲字形从哪来。 */
export function teachCards(level: CharLevel): TeachCard[] {
  return level.chars.slice(0, 4).map((ch) => {
    const entry = CHAR_BY_CH.get(ch);
    const made = COMPOSE_BY_RESULT.get(ch);
    return {
      parts: made ? made.parts : [],
      display: ch,
      speak: entry?.speak ?? ch,
      note: made
        ? `${made.parts.join(' + ')}，合起来就是「${ch}」`
        : entry?.parts.length
          ? `「${ch}」左边是 ${entry.parts[0]}，右边是 ${entry.parts[1] ?? ''}`
          : `「${ch}」是一个不能再拆开的字`,
    };
  });
}

function distractors(level: CharLevel, target: string, rand: () => number, k: number): string[] {
  return shuffled(
    level.chars.filter((c) => c !== target),
    rand,
  ).slice(0, k);
}

function makeFind(level: CharLevel, ch: string, rand: () => number, id: string): Item {
  const entry = CHAR_BY_CH.get(ch)!;
  return {
    kind: 'char-find',
    id,
    unit: unitKey('char', ch),
    ch,
    speak: entry.speak,
    options: shuffled([ch, ...distractors(level, ch, rand, 5)], rand),
    answer: ch,
  };
}

/** 组字：这一关里有字能由两个部件拼出来，就出一道 */
function makeCompose(level: CharLevel, ch: string, rand: () => number, id: string): Item | null {
  const made = COMPOSE_BY_RESULT.get(ch);
  if (!made) return null;
  const entry = CHAR_BY_CH.get(ch)!;
  return {
    kind: 'char-compose',
    id,
    unit: unitKey('char', ch),
    ch,
    parts: made.parts,
    speak: entry.speak,
    options: shuffled([ch, ...distractors(level, ch, rand, 5)], rand),
    answer: ch,
  };
}

/**
 * 归族：哪些字带这个偏旁。
 * 干扰项必须来自**别的族**——这一关的字本来就全都带这个偏旁，
 * 只拿本关的字摆上去，孩子闭着眼睛全点也全对。
 */
function makeFamily(level: CharLevel, rand: () => number, id: string): Item | null {
  const radical = level.radical;
  if (!radical) return null;
  const inLevel = level.chars.filter((ch) => CHAR_BY_CH.get(ch)?.parts.includes(radical));
  if (inLevel.length < 2) return null;
  const outsiders = ALL_CHARS.filter(
    (ch) => !level.chars.includes(ch) && !CHAR_BY_CH.get(ch)?.parts.includes(radical),
  );
  const taken = shuffled(inLevel, rand).slice(0, 4);
  const foils = shuffled(outsiders, rand).slice(0, 6 - taken.length);
  if (foils.length < 2) return null;
  return {
    kind: 'char-family',
    id,
    unit: unitKey('char', taken[0] ?? level.chars[0]),
    radical,
    radicalName: level.radicalName ?? null,
    speak: level.radicalName ?? radical,
    options: shuffled([...taken, ...foils], rand),
    answer: taken,
  };
}

export function planCharLesson(level: CharLevel, book: Book, today: string, seed: number): Plan {
  const rand = rng(seed + 31);
  const targets = pickTargets(book, level.chars, today, level.practice, new Set(), 'char');
  const cards = teachCards(level);
  const screens: Screen[] = cards.map((card, i) => ({ kind: 'teach', card, index: i }));

  const wantFamily = Boolean(level.radical);
  targets.forEach((ch, i) => {
    // 题型按位置轮换：归族每四题一次，组字每两题一次（这个字能拆才出），其余是找字
    let item: Item | null = null;
    if (wantFamily && i % 4 === 3) item = makeFamily(level, rand, `${level.id}-fam${i}`);
    if (!item && i % 2 === 0) item = makeCompose(level, ch, rand, `${level.id}-cmp${i}`);
    if (!item) item = makeFind(level, ch, rand, `${level.id}-find${i}`);
    screens.push({ kind: 'item', item, index: screens.length, retry: false });
  });

  return { screens, judged: targets.length };
}

/** 回炉：同一个字换一种问法 */
export function retryChar(level: CharLevel, item: Item, rand: () => number, id: string): Item {
  if (item.kind === 'char-find') {
    return makeCompose(level, item.ch, rand, id) ?? makeFind(level, item.ch, rand, id);
  }
  if (item.kind === 'char-compose') return makeFind(level, item.ch, rand, id);
  if (item.kind === 'char-family') return makeFind(level, item.answer[0], rand, id);
  return makeFind(level, level.chars[0], rand, id);
}
