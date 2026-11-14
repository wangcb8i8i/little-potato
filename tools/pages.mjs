// 每一关的词：由已经见过的字组成的词。
//
// 两个用途，一份数据：收尾「读一页」取前三个；做题时从这里取「可拼的词」。
//
// 判据只有一条：词的每个字都在『这一关及更早的关』里出现过。
// 「读得出来」= 每个字都见过；把没见过的字塞进一页，这一页就不是读，是猜。
//
// 同页的词尽量共享一个字：小土豆读错时换掉的是其中一块，孩子听得出差在哪。
// 换成一个毫不相干的词，判断就退化成「是不是这个词」。
//
// 生成与自检共用这一份：两边各写一套，就会一边改了另一边不知道。
import fs from 'node:fs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));

const charLevels = read('src/learn/data/charLevels.json');
const chars = read('src/learn/data/chars.json');
const wordsJson = read('src/learn/data/words.json');
const annotateWords = read('src/learn/data/annotateWords.json').words;
const syllables = read('src/learn/data/syllables.json');

const BY_CH = new Map(chars.map((c) => [c.ch, c]));
const WORDS_OF = new Map(wordsJson.map((x) => [x.ch, x.words]));

/** 拼音关的可选音节池。与 levels/pinyin.ts 的 ofPool(...) 同源 */
export const PY_LEVEL_POOLS = [
  { id: 'py-blend', pools: ['single'] },
  { id: 'py-tone', pools: ['single', 'compound'] },
  { id: 'py-final', pools: ['compound'] },
  { id: 'py-nasal', pools: ['nasal'] },
  { id: 'py-triple', pools: ['triple'] },
  // 注音关的单元是词，不是音节：它的一页就是注音表里挑三个词
  { id: 'py-annotate', words: true },
  // 听清它那一关跨四个池子：只差一个特征的两个音，可能一前一后落在不同池里
  { id: 'py-contrast', pools: ['single', 'compound', 'nasal', 'triple'] },
  // 一个音几个字那一关：一页还是三个词，读的是词，不是那一关的题型
  { id: 'py-tochar', pools: ['single', 'compound', 'nasal', 'triple'] },
];

// 词表是高频词表切出来的，混进了历史名、专名、拟声叠词：给孩子读的词要剔掉
const WORD_STOP = new Set([
  '口禾', '后赵', '月氏', '人氏', '森工', '弓身', '呀呀', '中叶', '一斗', '词条', '笔架', '中共', '皮子',
]);

// ü 的四种带调写法在 NFD 下会被拆成 u + 两点 + 调号，先换掉再拆，否则 ǖ 会退成 u
export const baseOf = (py) =>
  py
    .replace(/[üǖǘǚǜ]/g, 'v')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const pyOf = (word) =>
  [...word]
    .map((ch) => BY_CH.get(ch)?.py ?? '')
    .join(' ');

const shares = (a, b) => [...a].some((ch) => b.includes(ch));

/** 从候选里挑最多 3 个：先挑与其他词共享字最多的那个当锚，之后优先挂在链上 */
export function pickWords(cand, want = 3) {
  const links = new Map(cand.map((word) => [word, cand.filter((other) => other !== word && shares(other, word)).length]));
  const ordered = [...cand].sort((a, b) => links.get(b) - links.get(a));
  const out = [];
  for (const word of ordered) {
    if (out.length >= want) break;
    if (!out.length || out.some((picked) => shares(picked, word))) out.push(word);
  }
  // 共享字的挑不满，就把剩下的按顺序补进来：宁可不那么对立，也要把一页凑出来
  for (const word of ordered) {
    if (out.length >= want) break;
    if (!out.includes(word)) out.push(word);
  }
  return out.map((w) => ({ w, py: pyOf(w) }));
}

const twoCharWords = (ch) => (WORDS_OF.get(ch) ?? []).filter((w) => [...w].length === 2);

/** 一关的候选词：两个字都见过，且至少一个字是本关的。seen 由调用方按关卡顺序累积 */
export function charCandidates(level, seen) {
  const inLevel = new Set(level.chars);
  const inside = [];
  const outside = [];
  for (const ch of level.chars) {
    for (const word of twoCharWords(ch)) {
      if (WORD_STOP.has(word)) continue;
      const cs = [...word];
      if (!cs.every((c) => seen.has(c))) continue;
      if (inside.includes(word) || outside.includes(word)) continue;
      (cs.every((c) => inLevel.has(c)) ? inside : outside).push(word);
    }
  }
  return [...inside, ...outside];
}

/** 一个拼音关的候选词：每个字的音节都落在这个关的池子里 */
export function pyCandidates(level) {
  if (level.words) return annotateWords.map((row) => row.w);
  const pool = new Set(syllables.filter((s) => level.pools.includes(s.pool)).map((s) => s.base));
  const cand = [];
  for (const entry of wordsJson) {
    for (const word of entry.words) {
      const cs = [...word];
      if (cs.length !== 2 || WORD_STOP.has(word) || cand.includes(word)) continue;
      const readable = cs.every((c) => {
        const e = BY_CH.get(c);
        return e && e.py && pool.has(baseOf(e.py));
      });
      if (readable) cand.push(word);
    }
  }
  return cand;
}

/** 每关的候选词与最终那三个。候选留一份给自检判断「能不能共享字」 */
/** 一关最多备几个词：一节课最多 12 题，备多了也永远用不上，白占音轨 */
const MAX_WORDS = 12;

/** 先保证「一页」那三个是对立最强的，剩下的按原顺序补齐——做题时可拼的词越多越好 */
function fullPool(cand, cap) {
  const head = pickWords(cand, 3).map((x) => x.w);
  const rest = cand.filter((word) => !head.includes(word));
  return [...head, ...rest].slice(0, cap).map((w) => ({ w, py: pyOf(w) }));
}

export function pagePlan() {
  const seen = new Set();
  const out = [];
  for (const level of charLevels) {
    for (const ch of level.chars) seen.add(ch);
    const cand = charCandidates(level, seen);
    out.push({ id: level.id, cand, page: fullPool(cand, Math.max(3, Math.min(MAX_WORDS, level.practice))) });
  }
  for (const level of PY_LEVEL_POOLS) {
    const cand = pyCandidates(level);
    // 拼音的「一页」就是三个词的注音朗读，不需要备货
    out.push({ id: level.id, cand, page: pickWords(cand) });
  }
  return out;
}

export function buildPages() {
  return Object.fromEntries(pagePlan().map(({ id, page }) => [id, page]));
}
