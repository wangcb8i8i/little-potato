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
import { planKinds } from './sequence';
import { arcFrame, pickTargets, retryOf, teachTargets, unitKey, type Book } from './progress';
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
function teachCardOf(ch: string): TeachCard {
  const entry = CHAR_BY_CH.get(ch);
  const made = COMPOSE_BY_RESULT.get(ch);
  return {
    parts: made ? made.parts : [],
    display: [ch],
    speak: entry?.speak ?? ch,
    note: made
      ? `${made.parts.map((p) => `「${p}」`).join(' + ')}，合起来就是「${ch}」`
      : entry?.parts.length === 2
        ? `「${ch}」左边是「${entry.parts[0]}」，右边是「${entry.parts[1]}」`
        : entry?.parts.length === 1
          ? `「${ch}」里面有一个「${entry.parts[0]}」`
          : `「${ch}」是一个不能再拆开的字`,
  };
}

export function teachCardsFor(chars: readonly string[]): TeachCard[] {
  return chars.map(teachCardOf);
}

function distractors(level: CharLevel, target: string, rand: () => number, k: number): string[] {
  const inLevel = shuffled(
    level.chars.filter((c) => c !== target),
    rand,
  );
  if (inLevel.length >= k) return inLevel.slice(0, k);
  // 小关（4–5 字）干扰不够：选项正好是本关全部的字，孩子可以一个一个排掉
  const outside = shuffled(
    ALL_CHARS.filter((c) => c !== target && !inLevel.includes(c)),
    rand,
  );
  return [...inLevel, ...outside].slice(0, k);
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

export function planCharLesson(level: CharLevel, book: Book, today: string, seed: number, teach = true): Plan {
  const rand = rng(seed + 31);
  const retryAll = retryOf(book, level.chars, 'char');
  // 首尾从已稳的字里取：待回炉那趟不放热手，昨天的错字就是今天的开场
  const frame =
    level.practice >= 4
      ? arcFrame(book, level.chars, today, 'char', retryAll.length === 0, rand)
      : { head: [], tail: [] };
  const warm = [...frame.head, ...frame.tail];
  const retry = retryAll.slice(0, Math.max(0, level.practice - warm.length));
  const targets = [
    ...frame.head,
    ...retry,
    ...pickTargets(
      book,
      level.chars,
      today,
      Math.max(0, level.practice - retry.length - warm.length),
      new Set([...retry, ...warm]),
      'char',
      rand,
    ),
    ...frame.tail,
  ];
  const untracked = new Set(warm);
  // 教这一次要考的几个里最不熟的，不是固定的前 4 个。
  // 复习课不教：复习考的是「还认不认得」，先讲再考就测不出还记不记得
  const cards = teach ? teachCardsFor(teachTargets(book, targets, 'char', today)) : [];
  const screens: Screen[] = cards.map((card, i) => ({ kind: 'teach', card, index: i }));

  // 判断这一关能出几种题型；题型排在前面定，字在后面配。
  // 归族的门槛与 makeFamily 一致——排进去了却出不来，序列会当场塌回一串找字
  const composable = targets.filter((ch) => COMPOSE_BY_RESULT.has(ch)).length;
  const familyOk =
    Boolean(level.radical) &&
    level.chars.filter((ch) => CHAR_BY_CH.get(ch)?.parts.includes(level.radical!)).length >= 2;
  const kinds = planKinds(
    'char-find',
    targets.length,
    [
      { kind: 'char-compose', budget: composable },
      ...(familyOk ? [{ kind: 'char-family', budget: Math.floor(targets.length / 4) }] : []),
    ],
    seed + 31,
  );
  // 先把能拆的字留给组字位：抽题顺序是「到期优先」，让找字先挑会把它们吃掉，
  // 组字位就只能退化成找字，排好的序列当场塌回一串同型题。
  // 待回炉的字不动：它是「开课第一件事」，不能被组字位挤到后面。
  const pool = [...targets];
  const picked: string[] = new Array(kinds.length).fill('');
  kinds.forEach((kind, i) => {
    if (kind !== 'char-compose') return;
    const at = pool.findIndex((ch) => !untracked.has(ch) && !retry.includes(ch) && COMPOSE_BY_RESULT.has(ch));
    if (at >= 0) picked[i] = pool.splice(at, 1)[0];
  });
  kinds.forEach((_, i) => {
    if (!picked[i] && pool.length) picked[i] = pool.shift()!;
  });

  kinds.forEach((kind, i) => {
    const ch = picked[i];
    if (!ch) return;
    let item: Item | null = null;
    if (kind === 'char-family') item = makeFamily(level, rand, `${level.id}-fam${i}`);
    if (!item && kind === 'char-compose') item = makeCompose(level, ch, rand, `${level.id}-cmp${i}`);
    if (!item) item = makeFind(level, ch, rand, `${level.id}-find${i}`);
    screens.push({ kind: 'item', item, index: screens.length, retry: false, untracked: untracked.has(ch) });
  });

  return { screens, judged: screens.filter((s) => s.kind === 'item').length };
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
