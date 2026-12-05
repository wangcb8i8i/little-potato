/**
 * 英语科出题。
 *
 * 一关的单元就是它的八句话；跨关重名的那几句（a ball / a car / a bear）算同一个单元，
 * 所以第二关里有三句是"已经见过"的——这是要的，不是漏。
 *
 * 两种形制：
 *   en-pick  四张图里指一张
 *   en-find  六张图里自己找
 * 英语只有"指图"这一种动作，回炉能做的最多是把候选从四张摊到六张。
 * 比拼音那种换题型弱，但比原样重考强：四选一靠排除也能蒙，六张蒙不动。
 */
import { blockWrong, drawOf, neighborsOf, unitsOfEn, type EnLevel, type EnPhrase } from './enAttrs.ts';
import { arcFrame, pickTargets, retryOf, unitKey, type Book } from './progress.ts';
import { planKinds } from './sequence.ts';
import { rng } from './rng.ts';
import type { Item, Plan, Screen } from './lesson.ts';
import type { TeachRound } from './teachBack.ts';
import type { TeachCard } from './levels/pinyin.ts';

export const EN_KINDS = ['en-pick', 'en-find', 'en-letter'] as const;
export type EnKind = (typeof EN_KINDS)[number];

export type EnItem = Extract<Item, { kind: 'en-pick' | 'en-find' | 'en-letter' }>;

/**
 * 形近字母：字母认读的干扰项必须长得像（b/d、p/q、m/n），
 * 随便凑三个不相干的字母，孩子排除法就中了，等于没考。
 */
export const LETTER_NEAR: Record<string, string[]> = {
  A: ['E', 'O', 'U'],
  B: ['D', 'P', 'R'],
  C: ['O', 'G', 'E'],
  D: ['B', 'P', 'Q'],
  E: ['A', 'F', 'T'],
  F: ['E', 'T', 'L'],
  G: ['C', 'Q', 'O'],
  H: ['N', 'M', 'K'],
  I: ['L', 'T', 'J'],
  J: ['I', 'L', 'G'],
  K: ['H', 'X', 'R'],
  L: ['I', 'J', 'T'],
  M: ['N', 'W', 'H'],
  N: ['M', 'H', 'U'],
  O: ['C', 'G', 'Q'],
  P: ['B', 'D', 'R'],
  Q: ['O', 'G', 'P'],
  R: ['P', 'B', 'K'],
  S: ['C', 'Z', 'E'],
  T: ['I', 'L', 'F'],
  U: ['V', 'W', 'N'],
  V: ['U', 'W', 'Y'],
  W: ['V', 'U', 'M'],
  X: ['K', 'Y', 'Z'],
  Y: ['V', 'X', 'W'],
  Z: ['S', 'X', 'E'],
};

/** 示范卡要连图一起摆：只有英文的话，零基础的孩子看完还是不知道说的是哪个 */
export type EnTeachCard = TeachCard & { picture: EnPhrase };

const PICK_OPTIONS = 4;
/** 六张，不是八张：八张摊在手机上时每张只剩巴掌大，多出来那两张换来的难度不值得 */
const FIND_OPTIONS = 6;
/** 示范卡最多几张：多了这一趟就变成第二堂课 */
const TEACH_CARDS = 3;

/**
 * 一关要教的三个句子：句数与例句都写在关卡数据里（`enLevels.json` 的 teach）。
 * 不 import 数据：这个模块要能在 Node 里直接跑，带 JSON 的 import 会被拦下。
 */

function byText(level: EnLevel, text: string): EnPhrase {
  const found = level.phrases.find((phrase) => phrase.text === text);
  if (!found) throw new Error(`${level.id} 里没有「${text}」`);
  return found;
}

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * 场上摆哪几张。
 *
 * 干扰项只取"差一块"的邻居——内容编排保证了每句至少三个，这里再留一条兜底：
 * 邻居不够时从本关其余短语里补，宁可摆一张差两块，也不能让选项少于四张。
 */
function optionsFor(target: EnPhrase, level: EnLevel, rand: () => number, want: number): EnPhrase[] {
  const pool = drawOf(level);
  const near = shuffled(neighborsOf(target, pool), rand).slice(0, want - 1);
  if (near.length < want - 1) {
    const taken = new Set([target.text, ...near.map((p) => p.text)]);
    const rest = shuffled(pool.filter((p) => !taken.has(p.text)), rand);
    near.push(...rest.slice(0, want - 1 - near.length));
  }
  return shuffled([target, ...near], rand);
}

function letterOptions(target: EnPhrase, level: EnLevel, rand: () => number, want: number): EnPhrase[] {
  const all = new Map(level.phrases.map((phrase) => [phrase.letter ?? phrase.text, phrase]));
  const near = (LETTER_NEAR[target.text] ?? []).filter((letter) => all.has(letter));
  const taken = new Set([target.text, ...near]);
  const rest = shuffled([...all.keys()].filter((letter) => !taken.has(letter)), rand);
  const picked = [...near, ...rest].slice(0, want - 1).map((letter) => all.get(letter)!);
  return shuffled([target, ...picked], rand);
}

function makeItem(level: EnLevel, target: EnPhrase, kind: EnKind, rand: () => number, id: string): EnItem {
  const want = Math.min(kind === 'en-find' ? FIND_OPTIONS : PICK_OPTIONS, drawOf(level).length);
  const options = kind === 'en-letter' ? letterOptions(target, level, rand, want) : optionsFor(target, level, rand, want);
  return {
    kind,
    id,
    unit: unitKey('en', target.text),
    speak: target.text,
    levelId: level.id,
    options,
    answer: target.text,
  };
}

function teachCardOf(phrase: EnPhrase): EnTeachCard {
  return { parts: [], display: [phrase.text], speak: phrase.text, note: '', picture: phrase };
}

/** 这一关的教卡：三句短语 + 每句后头一句英文。零基础听不懂没关系，听的是「这团声音指这张图」 */
export const teachCardsOf = (level: EnLevel): EnTeachCard[] =>
  level.teach.map((entry) => {
    const card = teachCardOf(byText(level, entry.text));
    return { ...card, example: entry.say, speak: entry.text };
  });

/** 这一关全部八句都能当教卡：教哪三句由「教过没」决定，不由数据里写死的那三个决定 */
export const teachAllOf = (level: EnLevel): EnTeachCard[] =>
  level.phrases.map((phrase) => {
    const said = level.teach.find((entry) => entry.text === phrase.text);
    const card = teachCardOf(phrase);
    return { ...card, ...(said ? { example: said.say } : {}), speak: phrase.text };
  });

/** 首趟先讲五句：只讲三句的话，剩下五句第一次出现就直接进考题 */
const FIRST_VISIT_CARDS = 5;

export function planEnLesson(level: EnLevel, book: Book, today: string, seed: number, teach = true): Plan {
  const rand = rng(seed + 97);
  const visit = Math.max(1, book.visits?.[level.id] ?? 1);
  const allCards = teachAllOf(level);
  // 字母关不跟短语关套同一个公式：26 个字母，先按字母表顺序教三个、考十个
  const taughtUpTo =
    !teach || level.letter ? allCards.length : visit === 1 ? FIRST_VISIT_CARDS : allCards.length;
  const shown = !teach
    ? []
    : level.letter
      ? allCards.slice(0, 3)
      : visit === 1
        ? allCards.slice(0, FIRST_VISIT_CARDS)
        : visit === 2
          ? allCards.slice(FIRST_VISIT_CARDS)
          : allCards.filter((card) => (book.units[unitKey('en', card.speak)]?.state ?? 'learning') !== 'held').slice(0, 3);

  // 只考教过的：没讲过就发卷子，孩子只能靠试错凑对
  const allowed = new Set(allCards.slice(0, taughtUpTo).map((card) => card.speak));
  const units = unitsOfEn(level).filter((text) => allowed.has(text));
  const retryAll = retryOf(book, units, 'en');
  const frame =
    level.practice >= 4
      ? arcFrame(book, units, today, 'en', retryAll.length === 0, rand)
      : { head: [], tail: [] };
  const warm = [...frame.head, ...frame.tail];
  const retry = retryAll.filter((text) => !warm.includes(text)).slice(0, Math.max(0, level.practice - warm.length));
  const skip = new Set([...retry, ...warm]);
  const practice = Math.min(level.practice, Math.max(warm.length + retry.length, units.length));
  const picked = pickTargets(
    book,
    units,
    today,
    Math.max(0, practice - retry.length - warm.length),
    skip,
    'en',
    rand,
  );
  const targets = [...frame.head, ...retry, ...picked, ...frame.tail];
  const untracked = new Set(warm);

  const cards = teach ? shown : [];
  const screens: Screen[] = cards.map((card, i) => ({ kind: 'teach', card, index: i }));

  // 字母关只有一种动作：听一个字母名，指出那一牌
  const kinds = level.letter
    ? targets.map(() => 'en-letter' as EnKind)
    : planKinds('en-pick', targets.length, [{ kind: 'en-find', budget: Infinity }], seed + 97);
  targets.forEach((text, i) => {
    const item = makeItem(level, byText(level, text), kinds[i] as EnKind, rand, `${level.id}-${i}`);
    screens.push({ kind: 'item', item, index: screens.length, retry: false, untracked: untracked.has(text) });
  });

  return { screens, judged: targets.length };
}

/** 回炉：同一句话，把场子摊开 */
export function retryEn(level: EnLevel, item: EnItem, rand: () => number, id: string): EnItem {
  // 字母关摊不开：本来就只有四牌，重来一次还是四牌
  const kind: EnKind = level.letter ? 'en-letter' : item.kind === 'en-pick' ? 'en-find' : 'en-pick';
  return makeItem(level, byText(level, item.answer), kind, rand, id);
}

/** 差的是哪一块。只说这一句，不说答案——答案是第二击的事 */
const BLOCK_HINT = {
  obj: '换一样东西',
  n: '个数不对',
  color: '颜色不对',
  size: '大小不对',
} as const;

export function enHint(picked: EnPhrase, answer: EnPhrase): string | null {
  const block = blockWrong(picked, answer);
  return block ? BLOCK_HINT[block] : null;
}

/**
 * 收尾那一拍：小豆念一句，他判像不像。
 *
 * 小豆念错时换的是**同关里只差一块**的那一句（three red apples 换成 two red apples），
 * 差一块才听得出来差在哪；换成毫不相干的一句，判断就退化成"是不是这句"。
 * 两句都有音频——这一关的每一句都在清单里。
 */
export function planEnRounds(level: EnLevel, used: readonly string[], rand: () => number): TeachRound[] {
  const texts = [...new Set(used)].slice(0, TEACH_CARDS);
  if (!texts.length) return [];

  const missed = texts.map(() => rand() < 0.5);
  // 全对等于没在读，全错等于在耍他：两头各留一轮
  if (texts.length > 1) {
    if (missed.every(Boolean)) missed[Math.floor(rand() * texts.length)] = false;
    else if (!missed.some(Boolean)) missed[Math.floor(rand() * texts.length)] = true;
  }

  return texts.map((text, i) => {
    const phrase = byText(level, text);
    const near = neighborsOf(phrase, drawOf(level));
    const mimic = missed[i] && near.length ? near[Math.floor(rand() * near.length)] : phrase;
    return {
      unit: { unit: unitKey('en', text), text, speak: text, pic: phrase },
      mimic: mimic.text,
      mimicWrong: mimic.text !== text,
    };
  });
}
