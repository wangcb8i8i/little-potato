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
import pagesJson from './data/pages.json';
import charWordsJson from './data/charWords.json';
import composeJson from './data/compose.json';
import charNearJson from './data/charNear.json';
import charsJson from './data/chars.json';
import strokesJson from './data/strokes.json';
import type { StrokeShape } from './stroke.ts';
import { rng, type Item, type Plan, type Screen } from './lesson';
import { planKinds } from './sequence';
import { arcFrame, pickTargets, retryOf, unitKey, type Book } from './progress';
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
const ALL_SET = new Set(ALL_CHARS);

const COMPOSE = composeJson as { ch: string; parts: string[]; kind: string }[];
const COMPOSE_BY_RESULT = new Map(COMPOSE.map((c) => [c.ch, c]));

/**
 * 形近字：只差一两笔、光看字形分不出来的那一组。
 *
 * 这张表是手写的，不是算出来的：字形相似度机器算得出来，但「六岁的孩子会搞混哪两个」
 * 是另一件事——笔画数差得远的两字不会混，差在一点一横的才会。
 * 只收字表里真有的字：字体子集跟着字表走，表外字上屏是空白。
 */
const NEAR_GROUPS = (charNearJson as { groups: string[][] }).groups;
const NEAR_OF = (() => {
  const map = new Map<string, string[]>();
  for (const group of NEAR_GROUPS)
    for (const ch of group) map.set(ch, group.filter((other) => other !== ch));
  return map;
})();

/**
 * 笔顺：每笔是一串坐标（0–100，y 向下）。没有数据的字不摆描红——宁可不教，不教错。
 */
export const STROKES = strokesJson as unknown as Record<string, StrokeShape[]>;

export function strokesOf(ch: string): StrokeShape[] | null {
  return STROKES[ch] ?? null;
}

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
    py: entry?.py,
    note: made
      ? `${made.parts.map((p) => `「${p}」`).join(' + ')}，合起来就是「${ch}」`
      : entry?.parts.length === 2
        ? `「${ch}」左边是「${entry.parts[0]}」，右边是「${entry.parts[1]}」`
        : entry?.parts.length === 1
          ? `「${ch}」里面有一个「${entry.parts[0]}」`
          : `「${ch}」是一个不能再拆开的字`,
  };
}

const PAGES = pagesJson as Record<string, { w: string; py?: string }[]>;

/**
 * 教词：每关三个字，每个字两个词，每个词后面跟一句它站得进去的话。
 *
 * 这张表是手写的，不是从词频里算出来的：算得出「这个词出现过几次」，
 * 算不出「六岁的孩子听不听得出它指什么」。
 *
 * 词必须落在字表内——字形走自带子集字体，表外的字上屏是空白。
 * 例句反过来不进来约束：它只念不上屏，正是为了让它能自由用字、说成人话。
 */
const TEACH = charWordsJson as Record<string, { ch: string; words: { w: string; said: string }[] }[]>;

export type TeachWord = { text: string; py?: string; speak: string; said: string };

const pyOfWord = (word: string) => [...word].map((ch) => CHAR_BY_CH.get(ch)?.py ?? '').join(' ');

/** 这一关要教的三个字与它们的词 */
export const teachWordsOf = (level: CharLevel): { ch: string; words: TeachWord[] }[] =>
  (TEACH[level.id] ?? []).map((entry) => ({
    ch: entry.ch,
    words: entry.words.map((word) => ({ text: word.w, py: pyOfWord(word.w), speak: word.w, said: word.said })),
  }));

export function teachCardsOf(level: CharLevel): TeachCard[] {
  return teachWordsOf(level).map(({ ch, words }) => ({ ...teachCardOf(ch), words }));
}

/** 本关某一字的手写教卡：字 + 两个词 + 每个词一句例句 */
function handCardOf(level: CharLevel, ch: string): TeachCard | null {
  const entry = teachWordsOf(level).find((row) => row.ch === ch);
  return entry ? { ...teachCardOf(ch), words: entry.words } : null;
}

/**
 * 这一趟讲哪几个字。
 *
 * 先讲「有手写教卡且还不稳」的字；不够三个，就补「第一次遇到、但本关没有手写教卡」的字，
 * 用轻教卡（字形 + 读音 + 结构）——没有词与例句，但总比直接发卷子强。
 * 不写死三个字：写死就会反复讲已经会了的那三个，而他真不会的永远没人讲。
 */
function cardsFor(level: CharLevel, book: Book): TeachCard[] {
  const unsteady = level.chars.filter((ch) => {
    const state = book.units[unitKey('char', ch)]?.state;
    return state !== 'solid' && state !== 'held';
  });
  const picked: string[] = [];
  for (const ch of unsteady) {
    if (picked.length >= 3) break;
    if (handCardOf(level, ch)) picked.push(ch);
  }
  for (const ch of unsteady) {
    if (picked.length >= 3) break;
    if (!picked.includes(ch) && !book.units[unitKey('char', ch)]) picked.push(ch);
  }
  return picked.map((ch) => handCardOf(level, ch) ?? teachCardOf(ch));
}

/** 一关备着的那几个词：两个字都在这关及更早的关出现过（见 tools/pages.mjs） */
const wordsOf = (level: CharLevel): string[] => (PAGES[level.id] ?? []).map((p) => p.w);

/**
 * 拼词：听一个词，从字块里按顺序把它拼出来。
 *
 * 这是「做出来」，不是「认出来」：他得同时认对两个字，还得认出词序。
 * 拼错时豆子会把他拼出来的东西念出来——那是他自己的成品，不是提示。
 */
function makeBuild(level: CharLevel, word: string, rand: () => number, id: string): Item {
  const [a, b] = [...word] as [string, string];
  // 干扰优先用本关的字：全表随机抽出来的字，孩子一眼就能排除（那些字他没见过）
  const inLevel = shuffled(level.chars.filter((ch) => ch !== a && ch !== b), rand);
  const outside = shuffled(ALL_CHARS.filter((ch) => ch !== a && ch !== b && !inLevel.includes(ch)), rand);
  const rest = [...inLevel, ...outside].slice(0, 4);
  return {
    kind: 'char-build',
    id,
    unit: unitKey('char', a),
    chars: [a, b],
    speak: word,
    // 两个字 + 四个干扰：六张牌子，和「听音找字」一排一样多，认得上手是同一片场地
    blocks: shuffled([a, b, ...rest.slice(0, 4)], rand),
    answer: word,
  };
}

/** 读音去掉声调，只剩声母韵母：同音节异调的两个字，在三声被合成拉平的音源下分不开 */
const baseOf = (ch: string) => (CHAR_BY_CH.get(ch)?.speak ?? '').replace(/\d$/, '');

function distractors(level: CharLevel, target: string, rand: () => number, k: number): string[] {
  const base = baseOf(target);
  // 同音节异调的字不能做干扰项：孤立三声在音源里是平的，孩子选错不是因为不认得
  const usable = (c: string) => c !== target && baseOf(c) !== base;
  const inLevel = shuffled(level.chars.filter(usable), rand);
  if (inLevel.length >= k) return inLevel.slice(0, k);
  // 小关（4–5 字）干扰不够：选项正好是本关全部的字，孩子可以一个一个排掉
  const outside = shuffled(
    ALL_CHARS.filter((c) => usable(c) && !inLevel.includes(c)),
    rand,
  );
  return [...inLevel, ...outside].slice(0, k);
}

function makeFind(level: CharLevel, ch: string, rand: () => number, id: string): Extract<Item, { kind: 'char-find' | 'char-flash' | 'char-near' }> {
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
 * 闪现回忆：同一个字，把「看着找」换成「记住再找」。
 * 干扰项与找字题完全同一套，变的只是屏上的时序。
 */
function makeFlash(level: CharLevel, ch: string, rand: () => number, id: string): Item {
  return { ...makeFind(level, ch, rand, id), kind: 'char-flash' };
}

/**
 * 形近字：问法就是听音找字，换的是手上那副牌。
 *
 * 干扰项先取同组的形近字，不够才用普通干扰项补齐。同音节异调的同组字不能用：
 * 音源把孤立三声拉平了，听不出差别——那不是认字的问题。
 * 同组里一个能用的都不剩就不出这类题：只摆一个形近字，仍只是一道找字题。
 */
function makeNear(level: CharLevel, ch: string, rand: () => number, id: string): Item | null {
  const base = baseOf(ch);
  const family = (NEAR_OF.get(ch) ?? []).filter((other) => ALL_SET.has(other) && baseOf(other) !== base);
  if (!family.length) return null;
  const entry = CHAR_BY_CH.get(ch)!;
  const near = shuffled(family, rand).slice(0, 3);
  const rest = distractors(level, ch, rand, 5).filter((other) => !near.includes(other));
  return {
    kind: 'char-near',
    id,
    unit: unitKey('char', ch),
    ch,
    speak: entry.speak,
    options: shuffled([ch, ...near, ...rest].slice(0, 6), rand),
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
  // 题量跟着词量走，但要多留三道找字：拼不了词的字也得有机会上场，
  // 否则这一关的「八成已稳」永远凑不齐，孩子会被卡在第一关出不去。
  // 只排到词数，第一关就只剩三道题、全是拼词——那也是把孩子锁死在三个词上。
  // 没有词表的关（复习课）不适用：那里本来就不拼词。
  const words = wordsOf(level);
  const practice = words.length ? Math.min(level.practice, words.length + 3) : level.practice;
  const retryAll = retryOf(book, level.chars, 'char');
  // 首尾从已稳的字里取：待回炉那趟不放热手，昨天的错字就是今天的开场
  const frame =
    practice >= 4
      ? arcFrame(book, level.chars, today, 'char', retryAll.length === 0, rand)
      : { head: [], tail: [] };
  const warm = [...frame.head, ...frame.tail];
  const retry = retryAll.slice(0, Math.max(0, practice - warm.length));
  // 有词的字优先上场：词是这一版的做题主力，拼不了的字只能退回找字，
  // 让它们占掉短课的名额，孩子就一个词也拼不到
  const buildable = (ch: string) => words.some((w) => w[0] !== w[1] && w.includes(ch));
  const skip = new Set([...retry, ...warm]);
  const need = Math.max(0, practice - retry.length - warm.length);
  // 先从来得及拼的字里挑，名额没满才轮到拼不了的字：只在挑完之后排序不够——
  // 挑出来的三个字可能一个都没有词（实测 seed 1 就是三道找字）
  const wanted = pickTargets(book, level.chars.filter(buildable), today, need, skip, 'char', rand);
  for (const ch of wanted) skip.add(ch);
  const filler = pickTargets(book, level.chars.filter((ch) => !buildable(ch)), today, need - wanted.length, skip, 'char', rand);
  const targets = [...frame.head, ...retry, ...wanted, ...filler, ...frame.tail];
  const untracked = new Set(warm);
  // 每关固定教那三个字：词是手写的，不能按「这一趟最不熟」换——换一个就要另配词与例句。
  // 复习课不教：复习考的是「还认不认得」，先讲再考就测不出还记不记得。
  // 整关的字都稳了也不再讲：那一趟是复习，教词卡会把题目的位子挤掉
  const steady = level.chars.every((ch) => {
    const state = book.units[unitKey('char', ch)]?.state;
    return state === 'solid' || state === 'held';
  });
  const cards = teach && !steady ? cardsFor(level, book) : [];
  const screens: Screen[] = cards.map((card, i) => ({ kind: 'teach', card, index: i }));

  // 判断这一关能出几种题型；题型排在前面定，字在后面配。
  // 归族的门槛与 makeFamily 一致——排进去了却出不来，序列会当场塌回一串找字
  // 只算真正能排进组字位的字：被首尾（免记分）或回炉占住的，组字位拿不到它们，
  // 预算却按它们算了，那个位置就会静默退化成找字，把排好的节奏打乱
  const composable = targets.filter(
    (ch) => !untracked.has(ch) && !retry.includes(ch) && COMPOSE_BY_RESULT.has(ch),
  ).length;
  const familyOk =
    Boolean(level.radical) &&
    level.chars.filter((ch) => CHAR_BY_CH.get(ch)?.parts.includes(level.radical!)).length >= 2;
  // 形近兄弟够不够用，和「组字」一样得先算：预算按目标数拍，就会排进凑不出干扰项的字，
  // 那个位子静默退化成找字，排好的节奏当场乱掉
  const hasNear = (ch: string) =>
    (NEAR_OF.get(ch) ?? []).some((other) => ALL_SET.has(other) && baseOf(other) !== baseOf(ch));
  // 只算组字位拿不走的那些字：预算按「有兄弟的字」算，组字位先挑过一遍，
  // 形近位就会排进去一个凑不出干扰项的字，那个位子静默退化成找字
  const nearOnly = (ch: string) => hasNear(ch) && !COMPOSE_BY_RESULT.has(ch);
  const nearable = targets.filter((ch) => !untracked.has(ch) && !retry.includes(ch) && nearOnly(ch)).length;
  // 可拼的词：两个字都进过场，一节课里同一个词只用一次
  const used = new Set<string>();
  const builds: { ch: string; word: string }[] = [];
  for (const ch of targets) {
    // 叠字（天天、人人）在两块牌子下拼不出来，这一版先不做
    const word = words.find((w) => w[0] !== w[1] && !used.has(w) && w.includes(ch));
    if (!word) continue;
    used.add(word);
    builds.push({ ch, word });
  }

  // 词够多就以拼词为主（那是「做出来」）；词少就以找字为主，拼词当稀缺题型穿插。
  // 第一关只有三个可拼词，也会在第 2–3 题就遇到一个。
  // 有两个词就把拼词立成主型：拼词是这一科的「做出来」，
  // 词不够时多出来的位子自然退回找字（构造链会掉下去），不需要按比例先掐死
  const enough = builds.length >= 2;
  const kinds = planKinds(
    enough ? 'char-build' : 'char-find',
    targets.length,
    [
      // 词的存量就是拼词位的上限：允许多排一个位置，它就会退化成找字，
      // 把排好的节奏打乱（实测尾巴连出四道找字）。词不够时找字让位，不是拼词缩水
      ...(enough
        ? [{ kind: 'char-find', budget: Math.max(1, targets.length - builds.length) }]
        : [{ kind: 'char-build', budget: builds.length }]),
      { kind: 'char-compose', budget: composable },
      ...(familyOk ? [{ kind: 'char-family', budget: Math.floor(targets.length / 4) }] : []),
      // 闪现回忆：不靠数据，但要限量——它是这一关里唯一的「先把形记住」的动作，
      // 占多了这关就变成记忆课。排在最后：预算被砍时先砍它，不动拼词与组字
      { kind: 'char-flash', budget: Math.floor(targets.length / 4) },
      // 形近字：上限取「真有形近兄弟的字数」和四分之一题量中小的那个。
      // 它是同一种问法的另一副牌，不该占掉拼词与组字的位置
      { kind: 'char-near', budget: Math.min(nearable, Math.floor(targets.length / 4)) },
    ],
    seed + 31,
  );
  // 先把能拆的字留给组字位，再把有形近兄弟的留给形近位：抽题顺序是「到期优先」，
  // 让找字先挑会把它们吃掉，排好的序列当场塌回一串同型题。
  // 待回炉的字不动：它是「开课第一件事」，不能被别的题型挤到后面。
  const pool = [...targets];
  const picked: string[] = new Array(kinds.length).fill('');
  const buildQueue = [...builds];
  const takeFor = (kind: string, usable: (ch: string) => boolean) => {
    kinds.forEach((k, i) => {
      if (k !== kind || picked[i]) return;
      const at = pool.findIndex((ch) => !untracked.has(ch) && !retry.includes(ch) && usable(ch));
      if (at >= 0) picked[i] = pool.splice(at, 1)[0];
    });
  };
  takeFor('char-compose', (ch) => COMPOSE_BY_RESULT.has(ch));
  takeFor('char-near', nearOnly);
  kinds.forEach((_, i) => {
    if (!picked[i] && pool.length) picked[i] = pool.shift()!;
  });

  kinds.forEach((kind, i) => {
    let item: Item | null = null;
    let ch = picked[i] ?? '';
    if (kind === 'char-build') {
      const next = buildQueue.shift();
      if (next) {
        item = makeBuild(level, next.word, rand, `${level.id}-bld${i}`);
        ch = next.ch;
      }
    }
    if (!item && kind === 'char-family') item = makeFamily(level, rand, `${level.id}-fam${i}`);
    if (!item && kind === 'char-compose' && ch) item = makeCompose(level, ch, rand, `${level.id}-cmp${i}`);
    if (!item && kind === 'char-flash' && ch) item = makeFlash(level, ch, rand, `${level.id}-fls${i}`);
    if (!item && kind === 'char-near' && ch) item = makeNear(level, ch, rand, `${level.id}-nar${i}`);
    if (!item) {
      ch = ch || targets[i] || '';
      if (!ch) return;
      item = makeFind(level, ch, rand, `${level.id}-find${i}`);
    }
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
  // 闪过的那一下不算题型：回炉换回看得见的找字，才看得出他还认不认得
  if (item.kind === 'char-flash') return makeFind(level, item.ch, rand, id);
  // 形近字认错了，回炉回到普通找字：先确认这个字本身认得，再谈分不分得清
  if (item.kind === 'char-near') return makeFind(level, item.ch, rand, id);
  if (item.kind === 'char-family') return makeFind(level, item.answer[0], rand, id);
  // 拼词错了换回找字：同一个知识点换个形制，不是让他再拼一次刚拼过的那个词
  if (item.kind === 'char-build') return makeFind(level, item.chars[0], rand, id);
  return makeFind(level, level.chars[0], rand, id);
}
