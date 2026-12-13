// 内容自检：数据契约 + 判定内核。
// 用法：npm run verify
//
// 这里断言的是「库能不能用」，不是「代码跑得动」：
// 一个字缺拼音、一个音节拆不回去、一个族指向不存在的字，都会让孩子做到错题。
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
import { displaySyllable } from '../src/learn/pinyin.ts';
import { collectLines, EN_VOICE } from './audio-lines.mjs';
import { judgeConnect, judgeDrag, judgeFill, judgeOrder, judgePick, judgeSet } from '../src/learn/judge/index.ts';
import { planWordRounds } from '../src/learn/teachBack.ts';
import {
  blendHint, stepsHint, toneHint, buildHint, familyHint, soundsHint, placeHint, syllableHint,
  BLEND_SM, BLEND_YM, TONE_MARK, TONE_TONE, STEP_FIRST, STEP_SECOND,
  BUILD_FIRST, BUILD_SECOND, FAMILY_MISSING, FAMILY_EXTRA, SOUNDS_MISSING, SOUNDS_EXTRA,
  PLACE_TENS, PLACE_ONES, SYL_HEAD, SYL_TAIL, FIND_OTHER,
} from '../src/learn/feedback.ts';
import { parentLine, PARENT_WORD } from '../src/learn/summary.ts';
import { judgeTrace } from '../src/learn/stroke.ts';
import { buildPages, pagePlan } from './pages.mjs';
import { HINTS, SAY_HINT, TEACH_HINT, WRITE_HINT } from '../src/learn/hints.ts';
import { planEnLesson, retryEn, enHint } from '../src/learn/enPlan.ts';
import { unitsOfEn } from '../src/learn/enScene.ts';
import { rng as seedRng } from '../src/learn/rng.ts';

const read = (p) => JSON.parse(readFileSync(p, 'utf8'));
const chars = read('src/learn/data/chars.json');
const families = read('src/learn/data/families.json');
const syllables = read('src/learn/data/syllables.json');
const readings = read('src/learn/data/readings.json');

// 内容一改就要同步这里。写死是故意的：悄悄少 20 个字是这类产品最难发现的错。
const EXPECT = { chars: 689, syllables: 279, volume1a: 296, volume1b: 393 };

let failed = 0;
let passed = 0;
const check = (name, fn) => {
  try {
    const detail = fn();
    passed += 1;
    console.log(`  ✓ ${name}${detail ? ` · ${detail}` : ''}`);
  } catch (error) {
    failed += 1;
    console.log(`  ✗ ${name}\n      ${error.message}`);
  }
};
const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const numberWord = (n) => {
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const head = tens === 1 ? '十' : `${DIGITS[tens]}十`;
  return ones === 0 ? head : `${head}${DIGITS[ones]}`;
};

const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};

const section = (title) => console.log(`\n${title}`);

// ---------- 字 ----------

section('字表 chars.json');

check(`共 ${EXPECT.chars} 个字`, () => {
  assert(chars.length === EXPECT.chars, `实际 ${chars.length}`);
  return null;
});

check('字不重复', () => {
  const seen = new Set();
  for (const c of chars) {
    assert(!seen.has(c.ch), `${c.ch} 出现了两次`);
    seen.add(c.ch);
  }
  return null;
});

check('一上 296 / 一下 393（表内 300 + 400，去重后）', () => {
  const a = chars.filter((c) => c.volume === '1a').length;
  const b = chars.filter((c) => c.volume === '1b').length;
  assert(a === EXPECT.volume1a, `一上 ${a}`);
  assert(b === EXPECT.volume1b, `一下 ${b}`);
  return `${a} + ${b}`;
});

check('每个字有拼音和朗读串', () => {
  for (const c of chars) {
    assert(c.py && c.py.trim(), `${c.ch} 缺拼音`);
    assert(c.speak && c.speak.trim(), `${c.ch} 缺朗读串`);
  }
  return null;
});

check('朗读串的调号与拼音对得上', () => {
  const MARK_TONE = new Map();
  for (const marks of ['āáǎà', 'ōóǒò', 'ēéěè', 'īíǐì', 'ūúǔù', 'ǖǘǚǜ']) {
    [...marks].forEach((m, i) => MARK_TONE.set(m, i + 1));
  }
  let soft = 0;
  for (const c of chars) {
    const marked = [...c.py].filter((ch) => MARK_TONE.has(ch));
    const fromPy = marked.length ? MARK_TONE.get(marked[0]) : 0;
    const fromSpeak = Number(c.speak.at(-1)) || 0;
    if (fromPy === 0) {
      // 轻声：拼音不带调号，朗读串必须走 5 声（引擎读不出中性调，只能喂汉字）
      assert(fromSpeak === 5, `${c.ch} 是轻声，朗读串 ${c.speak} 却是 ${fromSpeak} 声`);
      soft += 1;
      continue;
    }
    assert(fromPy === fromSpeak, `${c.ch} 拼音 ${c.py} 是 ${fromPy} 声，朗读串 ${c.speak} 是 ${fromSpeak} 声`);
  }
  return `轻声 ${soft} 字`;
});

check('独体字没有部件，合体字有', () => {
  for (const c of chars) {
    assert(Array.isArray(c.parts), `${c.ch} 的 parts 不是数组`);
    if (c.solid) assert(c.parts.length === 0, `${c.ch} 标了独体却有部件`);
    else assert(c.parts.length > 0, `${c.ch} 标了合体却没有部件`);
  }
  const solid = chars.filter((c) => c.solid).length;
  return `独体 ${solid} / 合体 ${chars.length - solid}`;
});

check('族的归属都指得着', () => {
  const ids = new Set(families.map((f) => f.id));
  for (const c of chars) {
    if (c.family !== null) assert(ids.has(c.family), `${c.ch} 的族 ${c.family} 不存在`);
  }
  const owned = chars.filter((c) => c.family).length;
  return `${owned} 字有族，${chars.length - owned} 字无族`;
});

// ---------- 族 ----------

section('构字族 families.json');

check('族 id 不重复', () => {
  const seen = new Set();
  for (const f of families) {
    assert(!seen.has(f.id), `${f.id} 重复`);
    seen.add(f.id);
  }
  return `${families.length} 族`;
});

check('每族至少 3 个字', () => {
  for (const f of families) assert(f.members.length >= 3, `${f.id} 只有 ${f.members.length} 个字`);
  return null;
});

check('族的成员都在字表里，且真的含这个部件', () => {
  const byChar = new Map(chars.map((c) => [c.ch, c]));
  for (const f of families) {
    for (const member of f.members) {
      const c = byChar.get(member);
      assert(c, `${f.id} 里的 ${member} 不在字表`);
      assert(c.parts.includes(f.component), `${member} 的部件是 ${c.parts.join('+') || '（独体）'}，不含 ${f.component}`);
    }
    assert(['偏旁', '成字', '部件'].includes(f.kind), `${f.id} 的 kind 是 ${f.kind}`);
  }
  return null;
});

// ---------- 音节 ----------

section('音节表 syllables.json');

check(`共 ${EXPECT.syllables} 个音节`, () => {
  assert(syllables.length === EXPECT.syllables, `实际 ${syllables.length}`);
  return null;
});

check('音节不重复', () => {
  const seen = new Set();
  for (const s of syllables) {
    assert(!seen.has(s.base), `${s.base} 重复`);
    seen.add(s.base);
  }
  return null;
});

check('声母 + 韵母 能拼回原音节', () => {
  for (const s of syllables) {
    const rebuilt = s.sm + s.ym;
    const same = rebuilt === s.base || (['j', 'q', 'x', 'y'].includes(s.sm) && s.ym.startsWith('ü') && rebuilt.replace('ü', 'u') === s.base);
    assert(same, `${s.base} 拆成 ${s.sm || '∅'} + ${s.ym}，拼不回去`);
  }
  return null;
});

check('每个音节归到四类池之一', () => {
  const pools = {};
  for (const s of syllables) {
    assert(['single', 'compound', 'nasal', 'triple'].includes(s.pool), `${s.base} 落在 ${s.pool}`);
    pools[s.pool] = (pools[s.pool] ?? 0) + 1;
  }
  return `单韵母 ${pools.single} / 复韵母 ${pools.compound} / 鼻韵母 ${pools.nasal} / 三拼 ${pools.triple}`;
});

check('四个声调的朗读串与字形都对得上', () => {
  for (const s of syllables) {
    assert(s.tones.length === 4 && s.display.length === 4, `${s.base} 声调不是四条`);
    for (let t = 1; t <= 4; t++) {
      assert(s.tones[t - 1] === `${s.base}${t}`, `${s.base} 的 ${t} 声朗读串是 ${s.tones[t - 1]}`);
      const expected = displaySyllable(`${s.base}${t}`);
      assert(s.display[t - 1] === expected, `${s.base}${t} 写成 ${s.display[t - 1]}，应为 ${expected}`);
    }
  }
  return null;
});

check('每个字的读音都在音节表里', () => {
  const bases = new Set(syllables.map((s) => s.base));
  for (const c of chars) {
    const tone = Number(c.speak.at(-1)) || 0;
    const base = tone ? c.speak.slice(0, -1) : c.speak;
    assert(bases.has(base), `${c.ch} 读 ${c.speak}，但 ${base} 不在音节表`);
  }
  return null;
});

// ---------- 识字关 ----------

section('识字关 charLevels.json / compose.json / words.json');

const charLevels = read('src/learn/data/charLevels.json');
const compose = read('src/learn/data/compose.json');
const words = read('src/learn/data/words.json');
const charSet = new Set(chars.map((c) => c.ch));
const nearOf = new Map();
for (const group of read('src/learn/data/charNear.json').groups)
  for (const ch of group) nearOf.set(ch, group.filter((other) => other !== ch));

check('字关覆盖的字都在字表里且不重复', () => {
  const seen = new Set();
  for (const level of charLevels) {
    for (const ch of level.chars) {
      assert(charSet.has(ch), `${level.id} 里的 ${ch} 不在字表`);
      assert(!seen.has(ch), `${ch} 出现在两关里`);
      seen.add(ch);
    }
  }
  return `${charLevels.length} 关 / ${seen.size} 字`;
});

check('每关 4–14 个字，题量不超过字数', () => {
  let small = 0;
  for (const level of charLevels) {
    // 偏旁族关可以短：常用偏旁名称表里点过名的偏旁，不能因为字少就混进别的族
    const floor = level.radical ? 4 : 6;
    assert(level.chars.length >= floor && level.chars.length <= 14, `${level.id} 有 ${level.chars.length} 个字`);
    assert(level.practice <= level.chars.length, `${level.id} 题量比字数还多`);
    if (level.chars.length < 8) small += 1;
  }
  return `${charLevels.length} 关，其中 ${small} 关不到 8 字`;
});

check('带偏旁的关，每个成员字都真带这个偏旁', () => {
  const byChar = new Map(chars.map((c) => [c.ch, c]));
  let withRadical = 0;
  for (const level of charLevels) {
    if (!level.radical) continue;
    withRadical += 1;
    const hit = level.chars.filter((ch) => byChar.get(ch).parts.includes(level.radical));
    // 混进不带的字，「哪些字带这个偏旁」就自相矛盾：孩子会被告知「热」在王字旁那一关里
    assert(
      hit.length === level.chars.length,
      `${level.id} 有 ${level.chars.length - hit.length} 个字不带 ${level.radical}`,
    );
    assert(hit.length >= 2, `${level.id} 里带 ${level.radical} 的字只有 ${hit.length} 个`);
  }
  return `${withRadical} 关带偏旁`;
});

check('组字表：两块都是字，结果在表内，拆的不是纯笔画', () => {
  const STROKE = new Set(['一', '丨', '丿', '丶', '乙', '十', '八', '二', '三']);
  const NUMERALS = new Set([...'一二三四五六七八九十百千万']);
  for (const entry of compose) {
    assert(charSet.has(entry.ch), `${entry.ch} 不在字表`);
    assert(entry.parts.length === 2, `${entry.ch} 的部件不是两块`);
    for (const part of entry.parts) assert(charSet.has(part), `${entry.ch} 的部件 ${part} 不在字表`);
    // 两块都是笔画部件（一+一=二、十+一=土）是笔画级拆分，不能当组字教
    assert(!entry.parts.every((p) => STROKE.has(p)), `${entry.ch} 是纯笔画拼出来的`);
    assert(!NUMERALS.has(entry.ch), `${entry.ch} 是数字，拆法不可靠`);
  }
  return `${compose.length} 条`;
});

check('形近字表：组里都是表内的字，同组不同音', () => {
  const near = read('src/learn/data/charNear.json');
  const seen = new Set();
  let pairs = 0;
  for (const group of near.groups) {
    assert(group.length >= 2, `${group.join('')} 只有一个字，不算一组`);
    assert(new Set(group).size === group.length, `${group.join('')} 组内有重复`);
    for (const ch of group) {
      assert(charSet.has(ch), `形近组里的 ${ch} 不在字表`);
      if (seen.has(ch)) {
        assert(false, `${ch} 出现在两个形近组里：分不清它是谁家的兄弟`);
      }
      seen.add(ch);
    }
    // 同组必须读得出差别：同音节异调在音源里分不开，摆上去就是送分
    const bases = group.map((ch) => (chars.find((c) => c.ch === ch)?.py ?? '').replace(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/g, (m) => ({ ā: 'a', á: 'a', ǎ: 'a', à: 'a', ē: 'e', é: 'e', ě: 'e', è: 'e', ī: 'i', í: 'i', ǐ: 'i', ì: 'i', ō: 'o', ó: 'o', ǒ: 'o', ò: 'o', ū: 'u', ú: 'u', ǔ: 'u', ù: 'u', ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v' })[m]));
    pairs += group.length;
    assert(new Set(bases).size >= 2, `${group.join('')} 整组同音，听不出差别`);
  }
  return `${near.groups.length} 组 / ${pairs} 个字`;
});

check('词表：两字词，两个字都在表内', () => {
  for (const row of words) {
    assert(charSet.has(row.ch), `词表里的 ${row.ch} 不在字表`);
    for (const word of row.words) {
      assert([...word].length === 2, `${word} 不是两字词`);
      assert([...word].every((ch) => charSet.has(ch)), `${word} 含表外的字`);
    }
  }
  return `${words.length} 字 / ${words.reduce((s, x) => s + x.words.length, 0)} 词`;
});

check('字卡上带得下音和词：只有字形不算一张卡', () => {
  const pageData = read('src/learn/data/pages.json');
  const wordOf = new Set();
  for (const [id, page] of Object.entries(pageData)) {
    if (!id.startsWith('ch-')) continue;
    for (const word of page) for (const ch of [...word.w]) wordOf.add(ch);
  }
  const pyOf = new Map(chars.map((c) => [c.ch, c.py]));
  const pool = charLevels.flatMap((level) => level.chars);
  const noPy = pool.filter((ch) => !pyOf.get(ch));
  assert(noPy.length === 0, `没有读音的卡：${noPy.slice(0, 12).join('')}`);
  const noWord = pool.filter((ch) => !wordOf.has(ch));
  const cover = 1 - noWord.length / pool.length;
  // 不要求全覆盖（词表只给了一部分字），但不许悄无声息地掉到七成以下
  assert(cover >= 0.7, `带词的卡只剩 ${(cover * 100).toFixed(0)}%`);
  return `${pool.length} 张卡，${(cover * 100).toFixed(0)}% 带词`;
});

// ---------- 描红 ----------

section('描红 stroke.ts / strokes.json');

check('笔顺数据的形状与笔数对得上', () => {
  // 笔数写死：悄悄多一笔少一笔，是这类产品最难发现的错
  const COUNT = { 人: 2, 一: 1, 口: 3, 日: 4, 月: 4, 山: 3 };
  const strokes = read('src/learn/data/strokes.json');
  for (const [ch, list] of Object.entries(strokes)) {
    assert(charSet.has(ch), `${ch} 不在字表`);
    assert(COUNT[ch] === list.length, `${ch} 应该有 ${COUNT[ch]} 笔，写的是 ${list.length}`);
    for (const stroke of list) {
      assert(stroke.length >= 2, `${ch} 有一笔少于两个点`);
      for (const [x, y] of stroke) {
        assert(x >= 0 && x <= 100 && y >= 0 && y <= 100, `${ch} 有点出了方格：${x},${y}`);
      }
    }
  }
  return `${Object.keys(strokes).length} 个字 / ${Object.values(strokes).reduce((s, l) => s + l.length, 0)} 笔`;
});

check('描红的判定：起点、方向、长度、拐点四件事', () => {
  const line = [[20, 20], [80, 80]];
  assert(judgeTrace([[22, 22], [78, 78]], line), '照着写反而不认');
  assert(!judgeTrace([[80, 80], [20, 20]], line), '写反了也认');
  assert(!judgeTrace([[60, 24], [82, 78]], line), '起点差太多也认');
  assert(!judgeTrace([[22, 22], [30, 30]], line), '拖这么短也认');

  // 横折：从左上横到右上再折下——对角斜线不该算
  const bent = [[20, 20], [80, 20], [80, 80]];
  assert(judgeTrace([[20, 20], [50, 20], [80, 20], [80, 80]], bent), '沿着折线写反而不认');
  assert(!judgeTrace([[20, 20], [80, 80]], bent), '一条斜线把横折抄过去了');
  return '六条都对';
});

// ---------- 算术题池 ----------

section('算术题池 mathPool.json');

const mathPool = read('src/learn/data/mathPool.json');

check('答案与算式对得上', () => {
  for (const p of mathPool.problems) {
    const want = p.op === '+' ? p.a + p.b : p.a - p.b;
    assert(want === p.answer, `${p.id}: ${p.a}${p.op}${p.b} 应为 ${want}，写的是 ${p.answer}`);
    assert(p.answer >= 0, `${p.id} 答案是负数`);
  }
  return `${mathPool.problems.length} 题`;
});

check('补过程真的能补到 10', () => {
  let n = 0;
  for (const p of mathPool.problems) {
    if (!p.steps) continue;
    n += 1;
    const [first, second] = p.steps;
    const mid = p.op === '+' ? p.a + first : p.a - first;
    // 20 以内凑到 10，100 以内凑到整十（28+2=30）
    assert(mid % 10 === 0, `${p.id}: ${p.a}${p.op}${first} 得到 ${mid}，不是整十`);
    assert(first + second === p.b, `${p.id}: ${first}+${second} 不等于 ${p.b}`);
    assert(first >= 1 && second >= 1, `${p.id}: 拆出了 0（${first},${second}）`);
  }
  return `${n} 题有补过程`;
});

check('题干的运算词与算式同源', () => {
  // 减法有两种问法：拿走多少还剩、两边相差多少。「比…多」的题干要真有一个大数在前，
  // 否则那句话自己就不成立
  for (const p of mathPool.problems) {
    if (!p.text) continue;
    if (p.op === '+') {
      assert(/一共/.test(p.text), `${p.id}: 加法题干里没有「一共」— ${p.text}`);
      assert(!/还剩|吃掉|开走|飞走|拿走|用掉|用了|游走|分给/.test(p.text), `${p.id}: 加法题干用了减法词 — ${p.text}`);
    } else if (/比.+多/.test(p.text)) {
      assert(p.a > p.b, `${p.id}: 「比…多」却 a(${p.a}) ≤ b(${p.b}) — ${p.text}`);
      assert(p.answer === p.a - p.b, `${p.id}: 比较类的答案不是差 — ${p.text}`);
      assert(!/一共|又放进|又开来|又飞来/.test(p.text), `${p.id}: 比较类题干用了加法词 — ${p.text}`);
    } else {
      assert(/还剩/.test(p.text), `${p.id}: 减法题干里既没「还剩」也没「比…多」— ${p.text}`);
      assert(!/一共|又放进|又开来|又飞来/.test(p.text), `${p.id}: 减法题干用了加法词 — ${p.text}`);
    }
  }
  return `${mathPool.problems.filter((p) => p.text).length} 条情境`;
});

check('位值题的十位个位拆得对', () => {
  for (const p of mathPool.place) {
    assert(Math.floor(p.value / 10) === p.tens, `${p.id}: 十位错`);
    assert(p.value % 10 === p.ones, `${p.id}: 个位错`);
  }
  return `${mathPool.place.length} 题`;
});

check('示范卡的算式算得对', () => {
  const teach = read('src/learn/data/mathTeach.json');
  // 左、右两侧各自折出一个值（块按自己的符号连起来），两边必须相等。
  // 拆数卡（35 → 30 + 5）与组数卡（30 + 5 → 35）靠这条一起管住。
  const fold = (blocks, sep, where) => {
    if (!blocks.every((b) => /^\d+$/.test(b))) return null;
    let acc = Number(blocks[0]);
    for (const b of blocks.slice(1)) {
      assert(sep === '+' || sep === '−', `${where}: 数字块之间必须是 + 或 −，写的是「${sep}」`);
      acc = sep === '+' ? acc + Number(b) : acc - Number(b);
    }
    return acc;
  };
  let n = 0;
  for (const [level, cards] of Object.entries(teach)) {
    assert(cards.length > 0, `${level}: 一张示范卡都没有`);
    for (const card of cards) {
      const where = `${level}「${card.note}」`;
      assert(card.parts.length > 0 && card.display.length > 0, `${where}: 箭头有一边是空的`);
      const sep = card.sep ?? '+';
      const outSep = card.outSep ?? sep;
      assert(['+', '−', '或'].includes(sep), `${where}: 符号「${sep}」不在 +/−/或 里`);
      assert(['+', '−', '或'].includes(outSep), `${where}: 右侧符号「${outSep}」不在 +/−/或 里`);
      const left = fold(card.parts, sep, where);
      const right = fold(card.display, outSep, where);
      if (left === null && right === null) continue;
      assert(left !== null && right !== null, `${where}: 一边是数，一边不是，折不出等式`);
      assert(left === right, `${where}: 箭头两边不等 —— 左 ${left}，右 ${right}`);
      n += 1;
    }
  }
  return `${n} 张算式卡`;
});

check('示范卡不混用两套记数', () => {
  // 算式用阿拉伯、句子用汉字。一个块里同时装「3」和「十」，孩子得先认字才能算出这道算式。
  const teach = read('src/learn/data/mathTeach.json');
  let n = 0;
  for (const [level, cards] of Object.entries(teach)) {
    for (const card of cards) {
      for (const part of [...card.parts, ...card.display]) {
        const digits = /[0-9]/.test(part);
        const han = /[零一二三四五六七八九十百千]/.test(part);
        assert(!(digits && han), `${level}「${card.note}」: 块里混了两套记数 —— ${part}`);
        n += 1;
      }
    }
  }
  return `${n} 个块`;
});

check('题池够三个月不重复', () => {
  // 每周 4 次课，三科轮着来 —— 算术大约占三分之一，每次十来题
  const weeks = 13;
  const mathSessions = Math.round((4 * weeks) / 3);
  const itemsPerSession = 12;
  const need = mathSessions * itemsPerSession;
  assert(mathPool.problems.length >= need, `题池 ${mathPool.problems.length} 条，三个月算术要 ${need} 条`);
  return `${mathPool.problems.length} 条 ≥ ${need}（约 ${mathSessions} 次课）`;
});

// ---------- 字形 ----------

section('字形 fontCoverage.json');

check('字表的每个字都在字体子集里', () => {
  const covered = new Set(read('src/learn/data/fontCoverage.json'));
  const missing = chars.filter((c) => !covered.has(c.ch)).map((c) => c.ch);
  assert(missing.length === 0, `缺 ${missing.length} 个字形：${missing.slice(0, 12).join('')}`);
  return `${covered.size} 个字形`;
});

check('归族题的偏旁也在字体子集里', () => {
  const covered = new Set(read('src/learn/data/fontCoverage.json'));
  const all = read('src/learn/data/families.json').map((f) => f.component);
  const missing = all.filter((c) => !covered.has(c));
  assert(missing.length === 0, `缺偏旁字形：${missing.join(' ')}`);
  return `${all.length} 个偏旁`;
});

check('诗里的字也在字体子集里', () => {
  const covered = new Set(read('src/learn/data/fontCoverage.json'));
  const chars = readings.flatMap((one) => one.lines.flatMap((line) => line.zh.split('')));
  const missing = [...new Set(chars)].filter((ch) => !covered.has(ch));
  assert(missing.length === 0, `缺 ${missing.length} 个字形：${missing.join('')}`);
  return `${new Set(chars).size} 个字`;
});

// ---------- 读的诗 ----------

section('读的东西 readings.json');

const KINDS = new Set(['poem', 'rhyme', 'riddle', 'couplet', 'story']);

check('每篇都标了体裁，且是认得的', () => {
  for (const one of readings) {
    assert(KINDS.has(one.kind), `${one.id} 的 kind「${one.kind}」不认识`);
  }
  return `${new Set(readings.map((one) => one.kind)).size} 类 / ${readings.length} 篇`;
});

check('每句的拼音音节数与字数相等', () => {
  for (const one of readings) {
    for (const line of one.lines) {
      assert(line.py.length === line.zh.length, `${one.id}「${line.zh}」${line.zh.length} 字给了 ${line.py.length} 个拼音`);
    }
  }
  return `${readings.length} 篇`;
});

/**
 * 轻声：白话里必然出现（了 le、子 zi、妈妈 mā ma），而它天生不带调号。
 * 按「字 + 拼音」成对放行，所以「十 shi」这种漏调号的错拼仍会被抓出来。
 */
const NEUTRAL = new Set([
  '的de', '了le', '着zhe', '地de', '得de', '们men', '子zi', '头tou', '么me', '呢ne',
  '吗ma', '吧ba', '啊a', '呀ya', '过guo', '个ge', '不bu', '巴ba', '妈ma', '睛jing', '里li',
  '爸ba', '哥ge',
]);

check('每个拼音都要么带一个调号，要么在轻声表里；带调的要与音节表对得上', () => {
  // 课程音节表只管教的 279 个，诗里的字会超出它（鹅 é、盘 pán 都不在里面），
  // 所以表里有的必须与表一致，表里没有的只验形状
  const byBase = new Map(syllables.map((s) => [s.base, new Set(s.display)]));
  const TONES = /[\u0300\u0301\u0304\u030c]/g;
  for (const one of readings) {
    for (const line of one.lines) {
      for (const [k, py] of line.py.entries()) {
        const parts = py.normalize('NFD');
        const tones = parts.match(TONES) ?? [];
        if (!tones.length) {
          assert(NEUTRAL.has(line.zh[k] + py), `${one.id}「${line.zh}」的「${line.zh[k]}」念 ${py}：没调号，也不在轻声表里`);
          continue;
        }
        assert(tones.length === 1, `${one.id}「${line.zh}」里的 ${py} 声调数量不对`);
        // 去掉调号、保留 ü 上那两点，才能与音节表的 base 对上（lǜ → lü）
        const base = parts.replace(TONES, '').normalize('NFC');
        const known = byBase.get(base);
        if (known) assert(known.has(py), `${one.id}「${line.zh}」里的 ${py} 与音节表的 ${base} 对不上`);
      }
    }
  }
  return `${byBase.size} 个音节比过`;
});

check('三行以上、每首不重复', () => {
  const seen = new Set();
  for (const one of readings) {
    assert(!seen.has(one.id), `${one.id} 重复`);
    seen.add(one.id);
    assert(one.lines.length >= 3, `${one.id} 只有 ${one.lines.length} 句`);
  }
  return null;
});

// ---------- 教词 ----------

section('教词 charWords.json');

check('教词：每关至少三个字、每字两个词，词的字都在表内', () => {
  const teach = read('src/learn/data/charWords.json');
  const byLevel = new Map(charLevels.map((level) => [level.id, level]));
  let nCh = 0;
  let nWord = 0;
  for (const [id, list] of Object.entries(teach)) {
    const level = byLevel.get(id);
    assert(level, `${id} 不是识字关`);
    // 三个字是下限：少了教不到；往上加是「这一关的字尽量都教过」，
    // 但教卡多了会把题挤掉，每关加几个得看课时（见 ch-solid-1 的试点）
    assert(list.length >= 3, `${id} 只教了 ${list.length} 个字`);
    const seenCh = new Set();
    const seenWord = new Set();
    for (const entry of list) {
      assert(level.chars.includes(entry.ch), `${id} 教的「${entry.ch}」不在这关`);
      assert(!seenCh.has(entry.ch), `${id} 重复教「${entry.ch}」`);
      seenCh.add(entry.ch);
      nCh += 1;
      // 两个字是验收的尺子：能说出两个，才算这个字有词的落点
      assert(entry.words.length === 2, `${id}／${entry.ch} 有 ${entry.words.length} 个词`);
      for (const { w, said } of entry.words) {
        nWord += 1;
        assert([...w].length === 2, `${id}／${entry.ch}：「${w}」不是两字词`);
        assert(w.includes(entry.ch), `${id}／${entry.ch}：「${w}」不含这个字`);
        // 词要上屏：字形走自带子集字体，表外的字是空白格
        for (const ch of w) assert(charSet.has(ch), `${id}／${entry.ch}：「${w}」里的「${ch}」不在字表，上屏是空白`);
        assert(!seenWord.has(w), `${id}：「${w}」在这一关教了两次`);
        seenWord.add(w);
        // 例句是词唯一能指到东西的通道：它不含这个词，孩子听到的就是另一句话
        assert(said.includes(w), `${id}／${entry.ch}：例句里没有「${w}」：${said}`);
        assert([...said].length <= 14, `${id}／${entry.ch}：例句 ${[...said].length} 字太长：${said}`);
      }
    }
  }
  const missing = charLevels.filter((level) => !teach[level.id]).map((level) => level.id);
  assert(!missing.length, `${missing.length} 关没有教词：${missing.slice(0, 6).join(' ')}`);
  return `${charLevels.length} 关 / ${nCh} 字 / ${nWord} 词`;
});

// ---------- 出题的可答性 ----------

section('出题可答性（每题都必须 puntos 得到答案）');

// 这几个模块是 TS + 省略扩展名的相对导入，Node 直接加载不了：走 vite 的 ssr 加载
const { createServer } = await import('vite');
const vite = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { planMathLesson, waysOf, MATH_LEVELS, numberOptions } = await vite.ssrLoadModule('/src/learn/mathLesson.ts');
const { planCharLesson, CHAR_LEVELS, teachCardsOf } = await vite.ssrLoadModule('/src/learn/charLesson.ts');
const { planLesson: planPy, rng } = await vite.ssrLoadModule('/src/learn/lesson.ts');
const { PINYIN_LEVELS, SYLLABLES, contrastOf, LETTER_STROKES, letterStrokesOf } = await vite.ssrLoadModule('/src/learn/levels/pinyin.ts');
const { monotone, acceptableSeq } = await vite.ssrLoadModule('/src/learn/sequence.ts');
const { reviewLevel } = await vite.ssrLoadModule('/src/learn/review.ts');

const EMPTY = { units: {}, retry: [], enteredAt: {}, visits: {} };

check('教哪三个字跟着「他不会的」走，不写死', () => {
  let moved = 0;
  for (const level of CHAR_LEVELS) {
    const hand = teachCardsOf(level).map((card) => card.display[0]);
    if (!hand.length) continue;
    // 把有手写教卡的三个字标成已稳：这一趟就不该再讲它们
    const book = {
      ...EMPTY,
      units: Object.fromEntries(
        hand.map((ch) => [
          `char:${ch}`,
          { state: 'held', seen: 3, right: 3, wrong: 0, last: '2026-01-01', due: '2026-02-01' },
        ]),
      ),
    };
    const cards = planCharLesson(level, book, '2026-01-01', 7).screens.filter((s) => s.kind === 'teach');
    const shown = cards.map((screen) => screen.card.display[0]);
    assert(!shown.some((ch) => hand.includes(ch)), `${level.id} 又讲了已经稳了的字：${shown.join('')}`);
    // 剩下的字里有没教过的：只要本关还有不稳的字，就至少摆一张卡
    const unsteady = level.chars.filter((ch) => !hand.includes(ch));
    if (unsteady.length) {
      assert(cards.length > 0, `${level.id} 还有 ${unsteady.length} 个不稳的字，一张卡也没摆`);
      moved += 1;
    }
  }
  return `${moved} 关的教卡换了人`;
});

check('教词在课里：每关至少三张教词卡，每张两个词，排在最前面', () => {
  for (const level of CHAR_LEVELS) {
    const screens = planCharLesson(level, EMPTY, '2026-01-01', 7).screens;
    const teach = screens.filter((screen) => screen.kind === 'teach');
    assert(teach.length >= 3, `${level.id} 只教了 ${teach.length} 张卡`);
    // 教在题前面：先听够再考，反了就是把没教过的字拿去考
    assert(screens.slice(0, teach.length).every((screen) => screen.kind === 'teach'), `${level.id} 的教卡没排在最前面`);
    for (const screen of teach) {
      const words = screen.card.words ?? [];
      assert(words.length === 2, `${level.id} 的「${screen.card.display.join('')}」卡上 ${words.length} 个词`);
      // 词后面那句是「它指什么」的唯一载体：没有句就没有教
      for (const word of words) assert(word.said.includes(word.text), `${level.id}：「${word.text}」没有例句`);
    }
  }
  return `${CHAR_LEVELS.length} 关各至少 3 张卡`;
});

check('教屏只有一个出口，而且它在声音念完之后', () => {
  // 教屏上摆一个实体按钮，孩子就会先点它、再听——那一屏唯一要做的事就是听
  const page = readFileSync(new URL('../src/pages/Lesson2/LessonPage.tsx', import.meta.url), 'utf8');
  assert(!page.includes('跟着说一遍'), '教屏上又出现了「跟着说一遍」的按钮');
  // 「听完才出箭头」这一条由 exit.ts 那条行为断言证明，这里只守「教屏上不许长出实体按钮」

  assert(page.includes('SAY_HINT'), '答对之后请他开口那一拍没有任务句');
  return '教屏：听完才出箭头；开口在答对之后';
});

check('算术数字板：答案的名次不能总落在中间', () => {
  // 偏移是从答案两侧取的：只要名次不受控，「排除最大与最小、点中间」就是一条不用算术的路
  const tally = new Array(6).fill(0);
  let n = 0;
  for (const answer of [13, 15, 18, 20, 25, 28, 35, 42, 47, 58, 63, 76, 88]) {
    for (let i = 0; i < 80; i++) {
      // 种子要彼此无关：连着取 1..80 会让名次跟着种子的相关性跑偏，验的是种子不是板子
      const options = numberOptions(answer, rng(1 + i * 7919));
      assert(options.length === 6, `${answer}: 数字板只摆了 ${options.length} 个`);
      const sorted = [...options].sort((a, b) => a - b);
      tally[sorted.indexOf(answer)] += 1;
      n += 1;
    }
  }
  const worst = tally.map((count, rank) => ({ rank, share: count / n })).sort((a, b) => a.share - b.share)[0];
  assert(worst.share >= 0.1, `名次 ${worst.rank} 只占 ${(worst.share * 100).toFixed(1)}%：${tally.join(' / ')}`);
  return `6 个名次各 ≥ 10%（最低 ${(worst.share * 100).toFixed(1)}%）`;
});

check('算术题：要填的每个数都在数字板上', () => {
  let n = 0;
  for (const level of MATH_LEVELS) {
    for (let seed = 1; seed <= 12; seed++) {
      const plan = planMathLesson(level, EMPTY, '2026-01-01', seed);
      for (const screen of plan.screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        n += 1;
        // 数位与两步题要填两个数，两个空可能填同一个数：板上重复的牌子是必需的，不在这条里算
        if (item.kind === 'math-fill' || item.kind === 'math-model' || item.kind === 'math-pair') {
          assert(item.options.length === 6, `${item.id}: 数字板摆了 ${item.options.length} 个`);
          assert(new Set(item.options).size === 6, `${item.id}: 数字板有重复：${item.options.join(',')}`);
        }
        const need =
          item.kind === 'math-steps'
            ? item.steps
            : item.kind === 'math-fill' || item.kind === 'math-model'
              ? [item.answer]
              : item.kind === 'math-place'
                ? [item.tens, item.ones]
                : [];
        for (const value of need) {
          assert(item.options.includes(value), `${item.id}: 数字板没有 ${value}（板上是 ${item.options.join(',')}）`);
        }
        // 两个空要填同一个数时（11 的十位与个位、7+6 的两个 3），牌要够张：一张牌只能用一次
        for (const value of new Set(need)) {
          const have = item.options.filter((option) => option === value).length;
          const want = need.filter((n2) => n2 === value).length;
          assert(have >= want, `${item.id}: 板上只有 ${have} 张 ${value}，要填 ${want} 次`);
        }
      }
    }
  }
  return `${n} 道题`;
});

check('识字题：答案在场上，且选项不重复', () => {
  let n = 0;
  for (const level of CHAR_LEVELS) {
    for (let seed = 1; seed <= 6; seed++) {
      const plan = planCharLesson(level, EMPTY, '2026-01-01', seed);
      for (const screen of plan.screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        n += 1;
        if (item.kind === 'char-build') {
          // 拼词题交的是他自己摆出来的词，不是从选项里挑：答案是字块里的两个
          assert(new Set(item.blocks).size === item.blocks.length, `${item.id}: 字块重复`);
          for (const ch of item.chars) assert(item.blocks.includes(ch), `${item.id}: 字块里没有 ${ch}`);
          continue;
        }
        assert(new Set(item.options).size === item.options.length, `${item.id}: 选项重复`);
        if (item.kind === 'char-family') {
          for (const ch of item.answer) assert(item.options.includes(ch), `${item.id}: 场上没有 ${ch}`);
        } else {
          assert(item.options.includes(item.answer), `${item.id}: 场上没有答案 ${item.answer}`);
        }
      }
    }
  }
  return `${n} 道题`;
});

check('形近题：场上真有形近字，且答案只有一个', () => {
  let n = 0;
  for (const level of CHAR_LEVELS) {
    for (let seed = 1; seed <= 6; seed++) {
      const plan = planCharLesson(level, EMPTY, '2026-01-01', seed);
      for (const screen of plan.screens) {
        if (screen.kind !== 'item' || screen.item.kind !== 'char-near') continue;
        n += 1;
        const item = screen.item;
        assert(new Set(item.options).size === item.options.length, `${item.id}: 选项重复`);
        assert(item.options.includes(item.answer), `${item.id}: 场上没有答案`);
        const family = nearOf.get(item.ch) ?? [];
        assert(item.options.some((ch) => ch !== item.ch && family.includes(ch)), `${item.id}: 场上没有一个形近字`);
      }
    }
  }
  return `${n} 道形近题`;
});

check('三声在题里真的被考到：词里的声调题四调轮着问', () => {
  const level = PINYIN_LEVELS.find((l) => l.id === 'py-tone');
  const chars = new Map(read('src/learn/data/chars.json').map((row) => [row.ch, row]));
  const tally = [0, 0, 0, 0, 0];
  let words = 0;
  for (let seed = 1; seed <= 30; seed++) {
    for (const screen of planPy(level, EMPTY, '2026-01-01', seed).screens) {
      if (screen.kind !== 'item') continue;
      const item = screen.item;
      if (item.kind === 'tone') tally[item.answer.tone] += 1;
      if (item.kind !== 'tone-word') continue;
      words += 1;
      tally[item.answer] += 1;
      assert(item.answer >= 1 && item.answer <= 4, `${item.id}: 声调 ${item.answer}`);
      const ch = [...item.word][item.at];
      assert(ch === item.ch, `${item.id}: 圈出来的位置不是那个字`);
      // 圈出来的字本来就该是那个调：题面念的是词，圈错了就成了另一道题
      assert(Number((chars.get(ch)?.speak ?? '').slice(-1)) === item.answer, `${item.id}: 「${ch}」不是第 ${item.answer} 声`);
    }
  }
  // 不让三声变成死胡同，也不让它变成唯一答案：四个调大致平分
  const total = tally.slice(1).reduce((sum, n) => sum + n, 0);
  assert(total > 0, '一句声调题都没出');
  // 孤立音节问不到三声，所以三声只会出现在词题里；词题不够多，三声就还是没被考
  const wordsShare = words / total;
  assert(wordsShare >= 0.4, `词里的声调题只占 ${(wordsShare * 100).toFixed(1)}%，三声仍然考不到`);
  const share = tally[3] / total;
  assert(share >= 0.1, `三声只占 ${(share * 100).toFixed(1)}%，等于没考`);
  return `${words} 道词题（占 ${(wordsShare * 100).toFixed(0)}%）；三声占全部声调题 ${(share * 100).toFixed(1)}%`;
});

check('拼音题：答案在选项里', () => {
  let n = 0;
  for (const level of PINYIN_LEVELS) {
    if (level.pool.length === 0) continue;
    for (let seed = 1; seed <= 6; seed++) {
      const plan = planPy(level, EMPTY, '2026-01-01', seed);
      for (const screen of plan.screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        n += 1;
        if (item.kind === 'pick') {
          assert(item.options.includes(item.answer), `${item.id}: 选项里没有 ${item.answer}`);
        } else if (item.kind === 'blend') {
          assert(item.smPool.includes(item.answerSm), `${item.id}: 声母栏没有 ${item.answerSm}`);
          assert(item.ymPool.includes(item.answerYm), `${item.id}: 韵母栏没有 ${item.answerYm}`);
        }
      }
    }
  }
  return `${n} 道题`;
});

check('题型序列：连跑不超过 3；题型四种以上时还不许两步外推', () => {
  const seqOf = (plan) => plan.screens.filter((s) => s.kind === 'item').map((s) => s.item.kind);
  const longestRun = (seq) => {
    let run = 1;
    let best = 1;
    for (let i = 1; i < seq.length; i++) {
      run = seq[i] === seq[i - 1] ? run + 1 : 1;
      best = Math.max(best, run);
    }
    return best;
  };
  // 长度 4 的窗口只要在 1–3 格之外重演，就能被孩子两步外推（ABAB 就是 d=2）
  const folds = (seq) => {
    for (let d = 1; d <= 3; d++) {
      for (let i = 0; i + d + 4 <= seq.length; i++) {
        if ([0, 1, 2, 3].every((k) => seq[i + k] === seq[i + d + k])) return d;
      }
    }
    return 0;
  };

  const suites = [
    ['拼音', PINYIN_LEVELS, (level, seed) => planPy(level, EMPTY, '2026-01-01', seed)],
    ['识字', CHAR_LEVELS, (level, seed) => planCharLesson(level, EMPTY, '2026-01-01', seed)],
    ['算术', MATH_LEVELS, (level, seed) => planMathLesson(level, EMPTY, '2026-01-01', seed)],
  ];
  // 这一关的数据撑不起起伏：只出一种题型，或稀缺题型少到最好也只能连坐 4 题以上。
  // 这些关只能靠非题型的变换点换气（总图 M3-c），它们是要补内容的地方，不是要放宽判据的地方。
  const thin = [];
  let n = 0;
  for (const [name, levels, run] of suites) {
    for (const level of levels) {
      const seen = new Map();
      for (let seed = 1; seed <= 6; seed++) {
        const seq = seqOf(run(level, seed));
        n += 1;
        if (!seq.length) continue;
        if (monotone(seq)) {
          const tally = new Map();
          for (const kind of seq) tally.set(kind, (tally.get(kind) ?? 0) + 1);
          const base = Math.max(...tally.values());
          const scarce = seq.length - base;
          const why = scarce === 0 ? '只有一种题型' : `稀缺题型只有 ${scarce} 道，最好也只能连 ${Math.ceil(base / (scarce + 1))} 题`;
          seen.set(level.id, `${name} ${level.id}：${why}`);
          continue;
        }
        // 判据与出题侧同一份：连跑 ≤3；三种题型以上再要求没有 4 格重演
        assert(
          acceptableSeq(seq),
          `${name} ${level.id} seed ${seed}: 连跑 ${longestRun(seq)}，重演间隔 ${folds(seq)}——${seq.join(' ')}`,
        );
      }
      thin.push(...seen.values());
    }
  }
  return `${n} 趟通过；${thin.length} 关数据撑不起起伏：${thin.join('；')}`;
});

check('一关题量不超过 12 题', () => {
  // 15 分钟硬上限的结构保障：按每题 20–25 秒算，12 题加示范卡正好落在一关之内
  const rows = [
    ...PINYIN_LEVELS.map((level) => ['拼音', level.id, level.practice]),
    ...CHAR_LEVELS.map((level) => ['识字', level.id, level.practice]),
    ...MATH_LEVELS.map((level) => ['算术', level.id, level.practice]),
  ];
  const over = rows.filter(([, , n]) => n > 12);
  assert(!over.length, `${over.map(([bank, id, n]) => `${bank} ${id} 有 ${n} 题`).join('，')}`);
  return `${rows.length} 关，最长 ${Math.max(...rows.map(([, , n]) => n))} 题`;
});

check('十格阵上的点是数得出来的', () => {
  const mathTeach = read('src/learn/data/mathTeach.json');
  let frames = 0;
  for (const [id, cards] of Object.entries(mathTeach)) {
    for (const card of cards) {
      if (!card.frame) continue;
      frames += 1;
      const { inside, empty = 0, extra = 0, goneInside = 0, goneExtra = 0 } = card.frame;
      assert(inside >= 0 && inside <= 10, `${id}：格子里摆了 ${inside} 个点`);
      assert(inside + empty <= 10, `${id}：点加空格超过十格`);
      assert(extra >= 0, `${id}：格子外面是负的点`);
      assert(goneInside + goneExtra <= inside + extra, `${id}：划掉的点比摆出来的多`);
      // 卡片右边写的是结果：要么「点加外面的点，减掉划掉的」正好是它，
      // 要么「摆着的点 + 空着的格」正好是它——凑十那一张，那两个点就是还空着的两格
      const out = Number(card.display[0]);
      const byDots = inside + extra - goneInside - goneExtra;
      const byFill = inside + empty - goneInside - goneExtra;
      assert(byDots === out || byFill === out, `${id}：点数对不上 ${out}（${inside}+${empty}/${extra}-${goneInside}-${goneExtra}）`);
    }
  }
  assert(frames >= 4, `十格阵只有 ${frames} 张：凑十与退位各要两张`);
  return `${frames} 张十格阵，点与结果一致`;
});

check('示范卡的话都说得完整', () => {
  // note 是那一屏家长唯一能读到的句子；以「是」收尾＝半句话（单部件字的「右边是」后面什么都没有）
  const mathTeach = read('src/learn/data/mathTeach.json');
  const cards = [
    ...PINYIN_LEVELS.flatMap((level) => (level.teach ?? []).map((card) => [level.id, card])),
    ...CHAR_LEVELS.flatMap((level) => teachCardsOf(level).map((card) => [level.id, card])),
    ...Object.entries(mathTeach).flatMap(([id, list]) => list.map((card) => [id, card])),
  ];
  for (const [id, card] of cards) {
    // 独体字没有部件可讲，宁可不写也不写一句「它不能再拆开」——那句话教的是定义，不是这个字
    if (!card.note.trim() && card.parts.length === 0) continue;
    assert(card.note.trim().length > 0, `${id}: 示范卡没有 note`);
    // 部件名一律裹「」：不裹就分成不了「右边是「是」」（合法）和「右边是 」（半句）
    assert(!/[是中为和，、]\s*$/.test(card.note.trim()), `${id}：「${card.note}」收在半句上`);
  }
  return `${cards.length} 张卡的 note（独体字留白）`;
});

// ---------- 算术：退位减的两条路 ----------

section('算术：退位减的两条路');

check('对照屏：退位减每趟先摆一屏，两栏各是一条路', () => {
  const book = { units: {}, retry: [], enteredAt: {}, visits: {} };
  for (const id of ['ma-borrow20', 'ma-100carry']) {
    const level = MATH_LEVELS.find((l) => l.id === id);
    // 第二遍也要摆（静态教卡只摆第一遍，这一屏不跟那个规矩）
    for (const [name, plan] of [
      ['第一遍', planMathLesson(level, book, '2026-01-02', 9, true)],
      ['第 N 遍', planMathLesson(level, book, '2026-01-03', 10, false)],
    ]) {
      const teach = plan.screens.filter((s) => s.kind === 'teach');
      const at = teach.findIndex((s) => (s.card.ways ?? []).length > 0);
      assert(at >= 0, `${id}／${name}：没有对照屏`);
      const ways = teach[at].card.ways;
      assert(ways.map((w) => w.name).join('/') === '平十/破十', `${id}／${name}：两栏叫 ${ways.map((w) => w.name).join('/')}`);
      for (const way of ways) assert(way.say.length > 0, `${id}／${name}：${way.name} 那栏没有口诀`);
      // 教卡全部排在题前面
      const firstItem = plan.screens.findIndex((s) => s.kind === 'item');
      assert(
        plan.screens.slice(0, firstItem).every((s) => s.kind === 'teach'),
        `${id}／${name}：教卡没排在最前面`,
      );
    }
  }
  const borrow = MATH_LEVELS.find((l) => l.id === 'ma-borrow20');
  assert(
    planMathLesson(borrow, book, '2026-01-02', 9, true).screens[0].kind === 'teach',
    '二十以内退位减：第一屏不是对照屏',
  );
  return '两关 × 两遍都摆，一屏两栏';
});

check('两条路的每一步都算得对，而且都从「十」这里分岔', () => {
  const problems = read('src/learn/data/mathPool.json').problems.filter(
    (p) => p.op === '-' && (p.category === 'borrow20' || p.category === 'carry100'),
  );
  const parse = (step) => step.match(/^(\d+)\s*([\u2212+])\s*(\d+)\s*=\s*(\d+)$/);
  const num = (step, i) => Number(parse(step)[i]);
  for (const p of problems) {
    const ways = waysOf(p);
    for (const way of ways) {
      assert(way.steps.length === 2, `${p.id}／${way.name}：${way.steps.length} 步`);
      for (const step of way.steps) {
        const m = parse(step);
        assert(m, `${p.id}／${way.name}：算式写法怪：${step}`);
        const value = m[2] === '−' ? Number(m[1]) - Number(m[3]) : Number(m[1]) + Number(m[3]);
        assert(Number(m[4]) === value, `${p.id}／${way.name}：${step} 算错了`);
      }
      assert(num(way.steps[1], 4) === p.answer, `${p.id}／${way.name}：最后一步不是 ${p.answer}`);
    }
    const [ten, breakTen] = ways;
    // 平十：第一步落到整十
    assert(num(ten.steps[0], 4) === p.a - (p.a % 10), `${p.id}：平十第一步没落到整十`);
    if (p.a < 20) {
      // 二十以内只有那一个十：从十减，再把零头加回去
      assert(num(breakTen.steps[0], 1) === 10, `${p.id}：二十以内的破十不是从十减`);
      assert(num(breakTen.steps[1], 3) === p.a - 10, `${p.id}：二十以内破十没把零头加回去`);
    } else {
      // 一百以内是借一个十给个位：先十几减几，再把剩下的整十加回
      assert(num(breakTen.steps[0], 1) === (p.a % 10) + 10, `${p.id}：破十没从「十几」里减`);
      const back = num(breakTen.steps[1], 3);
      assert(back >= 10 && back % 10 === 0, `${p.id}：破十没把整十加回（加的是 ${back}）`);
    }
  }
  return `${problems.length} 道 × 2 条路`;
});

check('对照屏不入账：判分题数等于题屏数', () => {
  const book = { units: {}, retry: [], enteredAt: {}, visits: {} };
  for (const id of ['ma-borrow20', 'ma-100carry']) {
    const level = MATH_LEVELS.find((l) => l.id === id);
    const plan = planMathLesson(level, book, '2026-01-02', 9);
    const items = plan.screens.filter((s) => s.kind === 'item').length;
    assert(plan.judged === items, `${id}：判分 ${plan.judged} 题 ≠ 题屏 ${items} 屏`);
  }
  return '两关都不入账';
});

// ---------- 第一击的梯子 ----------

section('第一击的梯子 narrow.ts');

const { narrowOf, optionListOf, answerListOf } = await vite.ssrLoadModule('/src/learn/narrow.ts');

check('标调的台阶只收窄声调，且不碰正确的调', () => {
  for (const tone of [1, 2, 3, 4]) {
    const narrowed = narrowOf(
      { kind: 'tone', id: 't', unit: 'syl:ma', base: 'ma', speak: 'ma1', letters: ['m', 'a'], answer: { at: 1, tone } },
      seedRng(7),
      { tone: tone === 1 ? 2 : 1 },
    );
    assert(!narrowed.tone.includes(String(tone)), `第 ${tone} 声是答案，却被划掉了`);
    assert(narrowed.tone.length === 2, `该划两个调号，划了 ${narrowed.tone.length} 个`);
    assert(!narrowed.one.length, '标调不该划字母');
  }
  return '4 个调各留 2 个';
});

check('拼词与同音字也划得动，但答案不划', () => {
  const build = narrowOf(
    { kind: 'char-build', id: 'b', unit: 'char:人', chars: ['人', '口'], speak: '人口', blocks: ['人', '口', '大', '小', '天', '上'], answer: '人口' },
    seedRng(5),
  );
  assert(build.one.length === 1, `拼词该划一个干扰块，划了 ${build.one.length} 个`);
  assert(!['人', '口'].includes(build.one[0]), `划掉了答案字：${build.one[0]}`);

  const sounds = narrowOf(
    { kind: 'char-sound', id: 's', unit: 'syl:yu3', sound: 'yǔ', speak: 'yu3', options: ['雨', '语', '羽', '山', '水', '火'], answer: ['雨', '语', '羽'] },
    seedRng(9),
  );
  assert(sounds.one.length === 1, `同音字该划一个，划了 ${sounds.one.length} 个`);
  assert(!['雨', '语', '羽'].includes(sounds.one[0]), `划掉了答案字：${sounds.one[0]}`);

  const family = narrowOf(
    { kind: 'char-family', id: 'f', unit: 'char:河', radical: '氵', radicalName: null, speak: '氵', options: ['河', '江', '山', '水'], answer: ['河', '江'] },
    seedRng(9),
  );
  assert(family.one.length === 0, '归族不划牌（划错牌会把他往错的方向推）');
  return '拼词 1 / 同音字 1 / 归族 0';
});

check('划掉的永远是错的：答案留在场上，划完至少剩两个', () => {
  // 三块以下不划（划一个就等于指答案），六块划两个、四块划一个
  const four = narrowOf({ kind: 'pick', options: ['a', 'b', 'c', 'd'], answer: 'a' }, seedRng(3));
  assert(four.one.length === 1, `四选一只该划一个，划了 ${four.one.length} 个`);
  const three = narrowOf({ kind: 'pick', options: ['a', 'b', 'c'], answer: 'a' }, seedRng(3));
  assert(three.one.length === 0, `三选一不该划，划了 ${three.one.length} 个`);

  let n = 0;
  const look = (item, tried) => {
    const narrowed = narrowOf(item, seedRng(11), tried);
    n += 1;
    if (item.kind === 'blend') {
      assert(!narrowed.sm.includes(item.answerSm), `${item.id} 划掉了正确的声母`);
      assert(!narrowed.ym.includes(item.answerYm), `${item.id} 划掉了正确的韵母`);
      assert(narrowed.sm.length + narrowed.ym.length > 0, `${item.id} 两块都错却没划`);
      return;
    }
    const options = optionListOf(item);
    const answers = answerListOf(item);
    // 归族（多选）、拼词（两格）、标调（两个维度）不划：划一块帮不上忙
    if (!options.length) {
      assert(narrowed.one.length === 0, `${item.kind} 不该划却划了`);
      return;
    }
    // 先划他没碰过的：他试过的那个已经被这一下排除了，再划它一阶就白搭了
    if (tried?.one && !answers.includes(tried.one)) {
      const fresh = options.filter((v) => !answers.includes(v) && v !== tried.one);
      if (fresh.length >= narrowed.one.length) {
        assert(!narrowed.one.includes(tried.one), `${item.id} 划掉了他刚点过的那个`);
      }
    }
    for (const gone of narrowed.one) {
      assert(options.includes(gone), `${item.id} 划了场外的东西：${gone}`);
      assert(!answers.includes(gone), `${item.id}（${item.kind}）划掉了答案：${gone}`);
    }
    assert(
      options.length - narrowed.one.length >= 2,
      `${item.id} 划完只剩 ${options.length - narrowed.one.length} 个候选`,
    );
  };

  for (const level of PINYIN_LEVELS) {
    for (let seed = 1; seed <= 4; seed++) {
      for (const screen of planPy(level, EMPTY, '2026-01-01', seed).screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        // 给他一次「两块都填错」的最差情况：两边都该被划
        look(item, {
          one: optionListOf(item).find((v) => !answerListOf(item).includes(v)) ?? null,
          sm: item.smPool ? (item.smPool.find((v) => v !== item.answerSm) ?? null) : null,
          ym: item.ymPool ? (item.ymPool.find((v) => v !== item.answerYm) ?? null) : null,
        });
      }
    }
  }
  for (const level of CHAR_LEVELS) {
    for (let seed = 1; seed <= 4; seed++) {
      for (const screen of planCharLesson(level, EMPTY, '2026-01-01', seed).screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        const opts = optionListOf(item);
        // 拿一个错的当「他刚才点的那个」，逼着划梯子绕开它
        const wrongOne = opts.find((v) => !answerListOf(item).includes(v)) ?? null;
        look(item, { one: wrongOne });
      }
    }
  }
  for (const level of MATH_LEVELS) {
    for (let seed = 1; seed <= 4; seed++) {
      for (const screen of planMathLesson(level, EMPTY, '2026-01-01', seed).screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        const opts = optionListOf(item);
        const wrongOne = opts.find((v) => !answerListOf(item).includes(v)) ?? null;
        look(item, { one: wrongOne });
      }
    }
  }
  for (const level of read('src/learn/data/enScenes.json')) {
    for (let seed = 1; seed <= 4; seed++) {
      for (const screen of planEnLesson(level, EMPTY, '2026-01-01', seed).screens) {
        if (screen.kind !== 'item') continue;
        const item = screen.item;
        const opts = optionListOf(item);
        const wrongOne = opts.find((v) => !answerListOf(item).includes(v)) ?? null;
        look(item, { one: wrongOne });
      }
    }
  }
  return `${n} 道题`;
});

// ---------- 音频 ----------

section('音频 audio.json');

const audio = read('src/learn/audio.json');

check('每个音节的四个声调都有预生成音频', () => {
  const missing = [];
  for (const s of syllables) {
    for (const tone of s.tones) if (!audio[tone]) missing.push(tone);
  }
  assert(missing.length === 0, `缺 ${missing.length} 条：${missing.slice(0, 12).join(' ')}`);
  return `${syllables.length * 4} 条全覆盖`;
});

check('每个识字关的字都有读音音频', () => {
  const missing = [];
  const inLevels = new Set(charLevels.flatMap((l) => l.chars));
  for (const c of chars) {
    if (inLevels.has(c.ch) && !audio[c.speak]) missing.push(c.ch);
  }
  assert(missing.length === 0, `缺 ${missing.length} 个：${missing.slice(0, 10).join('')}`);
  return `${inLevels.size} 字`;
});

check('偏旁名称都有音频', () => {
  const families = read('src/learn/data/families.json');
  const missing = families.filter((f) => f.name && !audio[f.name]).map((f) => f.name);
  assert(missing.length === 0, `缺：${missing.join('、')}`);
  return `${families.filter((f) => f.name).length} 个偏旁名`;
});

check('每道口算题与情境题都有音频', () => {
  const missing = [];
  for (const p of mathPool.problems) {
    const said = p.op === '+' ? `${numberWord(p.a)}加${numberWord(p.b)}` : `${numberWord(p.a)}减${numberWord(p.b)}`;
    if (!audio[said]) missing.push(said);
    if (p.text) {
      const localized = p.text.replace(/\s*\d+\s*/g, (digits) => numberWord(Number(digits.trim())));
      if (!audio[localized]) missing.push(localized);
    }
  }
  assert(missing.length === 0, `缺 ${missing.length} 条：${missing.slice(0, 5).join(' / ')}`);
  return `${mathPool.problems.length} 题`;
});

check('新链路的固定台词都有音频', () => {
  const lines = [
    '先听一遍',
    '听一听，把两块推到中间',
    '听一听，标在哪、是第几声',
    '听一听，是哪一个',
    '明天还会见到这几块',
    '明天还会见到新的音节',
    '再试一次',
  ];
  const missing = lines.filter((line) => !audio[line]);
  assert(missing.length === 0, `缺：${missing.join('、')}`);
  return null;
});

check('要念的台词全都有音频（数据里每一个 + 写死短语）', () => {
  const lines = collectLines(new URL('../', import.meta.url));
  const missing = [...lines.keys()].filter((line) => !audio[line]);
  assert(missing.length === 0, `缺 ${missing.length} 条：${missing.slice(0, 10).join('、')}`);
  return `${lines.size} 条`;
});

check('代码里写死的台词都在音频清单里', () => {
  // 只扫字面量调用（say('…') 这类）；变量形式的台词由上面「要念的台词」那条守
  const pattern = /(?:^|[^\w.])(?:say|playOrSpeak|queueSpeak|playSequence)\(\s*(?:\[\s*)?'([^']+)'/g;
  const files = [];
  const walk = (dir) => {
    for (const entry of require('node:fs').readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(path);
    }
  };
  walk('src');
  const found = new Map();
  for (const file of files) {
    for (const match of readFileSync(file, 'utf8').matchAll(pattern)) {
      if (match[1]) found.set(match[1], file);
    }
  }
  const missing = [...found].filter(([line]) => !audio[line]);
  assert(missing.length === 0, `缺：${missing.map(([line, file]) => `${line}（${file}）`).join('、')}`);
  return `${found.size} 句`;
});

check('音频文件都在目录里', () => {
  const fs = require('node:fs');
  const missing = Object.entries(audio).filter(([, id]) => !fs.existsSync(`public/audio/${id}.m4a`));
  assert(missing.length === 0, `缺 ${missing.length} 个文件：${missing.slice(0, 6).map(([k]) => k).join(' ')}`);
  return `${Object.keys(audio).length} 条 key`;
});

// ---------- 判定内核 ----------

section('判定 judge/');

check('指：挑对了通过，挑错了不过', () => {
  assert(judgePick('日', '日').ok, '挑对却判错');
  assert(!judgePick('目', '日').ok, '挑错却判对');
  return null;
});

check('填：多个等价解都算对', () => {
  assert(judgeFill([2, 3], [[2, 3]]).ok, '标准解没通过');
  assert(judgeFill(['2', '3'], [[2, 3]]).ok, '数字写成字符串就判错');
  assert(!judgeFill([3, 2], [[2, 3]]).ok, '顺序错了却通过');
  assert(judgeFill([10], [[10], [8 + 2]]).ok, '等价解没通过');
  return null;
});

check('接：两块相撞，顺序有意义', () => {
  assert(judgeConnect(['b', 'a'], 'ba').ok, 'b+a 没拼出 ba');
  assert(judgeConnect(['j', 'i', 'a'], 'jia').ok, '三拼不成立');
  assert(judgeConnect(['j', 'ü'], 'ju').ok, 'j+ü 应写作 ju');
  assert(!judgeConnect(['b', 'i'], 'ba').ok, 'b+i 判成了 ba');
  // 组字走组字表：拼不成字时 resolve 返回空串，直接判不过
  const table = { '日+月': '明', '人+木': '休' };
  const compose = (parts) => table[parts.join('+')];
  assert(judgeConnect(['日', '月'], '明', compose).ok, '日月不成明');
  assert(!judgeConnect(['月', '日'], '明', compose).ok, '月日也判成明了');
  assert(!judgeConnect(['日', '木'], '明', compose).ok, '日+木 判成了明');
  return null;
});

check('拖：整张摆放表比对', () => {
  assert(judgeDrag({ 江: '氵', 河: '氵' }, { 江: '氵', 河: '氵' }).ok, '全对却判错');
  assert(!judgeDrag({ 江: '氵', 河: '木' }, { 江: '氵', 河: '氵' }).ok, '放错却通过');
  assert(!judgeDrag({ 江: '氵', 河: '氵', 树: '氵' }, { 江: '氵', 河: '氵' }).ok, '多放一块却通过');
  return null;
});

check('选一组：少点一个、多点一个都不过', () => {
  assert(judgeSet(['江', '河'], ['江', '河']).ok, '全对却判错');
  assert(!judgeSet(['江'], ['江', '河']).ok, '少点一个却过了');
  assert(!judgeSet(['江', '河', '树'], ['江', '河']).ok, '多点一个却过了');
  assert(!judgeSet([], ['江']).ok, '什么都没点却过了');
  return null;
});

check('排：顺序全对才过', () => {
  assert(judgeOrder(['3', '8', '13'], ['3', '8', '13']).ok, '排对却判错');
  assert(!judgeOrder(['8', '3', '13'], ['3', '8', '13']).ok, '排错却通过');
  assert(!judgeOrder(['3', '8'], ['3', '8', '13']).ok, '少一个却通过');
  return null;
});

// ---------- 进度与状态机 ----------

section('读一页 teachBack.ts');

const pages = read('src/learn/data/pages.json');

// 拼音关的 id 只在 TS 里，Node import 不进来；扫源码，只为了拦住「加了关却没给页」
const pySource = readFileSync('src/learn/levels/pinyin.ts', 'utf8');
const pyLevels = [...pySource.matchAll(/id: '([^']+)'[\s\S]*?(?=id: '|$)/g)]
  .map((m) => ({ id: m[1], blocked: /blocked:/.test(m[0]) }))
  .filter((l) => l.id.startsWith('py-') && !l.blocked);

check('每个拼音关都有一页，且不少于两个词', () => {
  const thin = pyLevels.filter((l) => (pages[l.id] ?? []).length < 2).map((l) => l.id);
  assert(thin.length === 0, `不够两个词：${thin.join(' ')}`);
  const orphan = Object.keys(pages).filter((id) => id.startsWith('py-') && !pyLevels.some((l) => l.id === id));
  assert(orphan.length === 0, `页没有对应的关：${orphan.join(' ')}`);
  return `${pyLevels.length} 关`;
});

check('每个识字关都有一页，且不少于两个词', () => {
  const thin = charLevels.filter((l) => (pages[l.id] ?? []).length < 2).map((l) => l.id);
  assert(thin.length === 0, `不够两个词：${thin.slice(0, 8).join(' ')}`);
  return `${charLevels.length} 关`;
});

check('一页里的每个字都在这关及更早的关里出现过', () => {
  const seen = new Set();
  const bad = [];
  for (const level of charLevels) {
    for (const ch of level.chars) seen.add(ch);
    for (const word of pages[level.id] ?? []) {
      for (const ch of [...word.w]) if (!seen.has(ch)) bad.push(`${level.id}:${word.w}`);
    }
  }
  // 混进没见过的字，这一页就不是读，是猜
  assert(bad.length === 0, `没学过的字：${bad.slice(0, 6).join(' ')}`);
  return null;
});

check('拼音页的注音与字表一致', () => {
  const byChar = new Map(chars.map((c) => [c.ch, c.py]));
  const bad = [];
  for (const level of pyLevels) {
    for (const word of pages[level.id] ?? []) {
      const want = [...word.w].map((ch) => byChar.get(ch) ?? '?').join(' ');
      if (word.py !== want) bad.push(`${word.w}: ${word.py} ≠ ${want}`);
    }
  }
  assert(bad.length === 0, bad.slice(0, 5).join(' / '));
  return null;
});

check('同页至少两个词共一个字（小土豆读错时差别只有一块）', () => {
  const bad = [];
  for (const { id, cand, page } of pagePlan()) {
    if (page.length < 2) continue;
    // 候选里有能共享的却没选到，就是挑错了
    const hasPair = cand.some((a, i) => cand.some((b, j) => i !== j && [...a].some((ch) => b.includes(ch))));
    const linked = page.some((a, i) => page.some((b, j) => i !== j && [...a.w].some((ch) => b.w.includes(ch))));
    if (hasPair && !linked) bad.push(`${id}:${page.map((p) => p.w).join('/')}`);
  }
  assert(bad.length === 0, bad.slice(0, 6).join(' '));
  return null;
});

check('pages.json 与生成器一致（候选或规则改了要重跑）', () => {
  const fresh = buildPages();
  const now = read('src/learn/data/pages.json');
  const drift = Object.keys(fresh).filter((id) => JSON.stringify(fresh[id]) !== JSON.stringify(now[id]));
  assert(drift.length === 0, `对不上：${drift.slice(0, 6).join(' ')}（npm run pages）`);
  return `${Object.keys(fresh).length} 关`;
});

check('一页里的每个词都有预生成音频', () => {
  const audio = read('src/learn/audio.json');
  const missing = [...new Set(Object.values(pages).flat().map((p) => p.w))].filter((w) => !audio[w]);
  assert(missing.length === 0, `缺 ${missing.length} 个：${missing.slice(0, 8).join(' ')}`);
  return `${new Set(Object.values(pages).flat().map((p) => p.w)).size} 个词`;
});

check('小土豆读错时一定换成了同页的另一个词，且两头都留一轮', () => {
  let wrongRounds = 0;
  let rightRounds = 0;
  for (const [id, page] of Object.entries(pages)) {
    if (page.length < 2) continue;
    const words = new Set(page.map((p) => p.w));
    for (let seed = 1; seed <= 40; seed++) {
      let a = seed;
      const rand = () => {
        a = (a * 1664525 + 1013904223) >>> 0;
        return a / 4294967296;
      };
      const rounds = planWordRounds(page, rand);
      assert(rounds.length === Math.min(3, page.length), `${id}: 轮数 ${rounds.length}`);
      for (const round of rounds) {
        assert(words.has(round.mimic), `${id}: 小土豆念了页外的「${round.mimic}」`);
        assert(
          round.mimicWrong === (round.mimic !== round.unit.speak),
          '念的是原词却标成了念错，孩子按「对」永远过不了',
        );
      }
      const wrong = rounds.filter((r) => r.mimicWrong).length;
      assert(wrong >= 1, `${id}: 整页小土豆全读对了：这一拍等于没有在读`);
      assert(wrong <= rounds.length - 1, `${id}: 整页小土豆全读错了：他会以为小土豆在耍他`);
      wrongRounds += wrong;
      rightRounds += rounds.length - wrong;
    }
  }
  return `${wrongRounds} 轮读错 / ${rightRounds} 轮读对`;
});

check('带调写法能反查出唯一读音（答错时要念出他点的那一下）', () => {
  const seen = new Map();
  for (const syl of syllables) {
    for (const tone of syl.tones) {
      const display = displaySyllable(tone);
      if (seen.has(display) && seen.get(display) !== tone) {
        throw new Error(`${display} 同时对应 ${seen.get(display)} 与 ${tone}`);
      }
      seen.set(display, tone);
    }
  }
  return `${seen.size} 个写法`;
});

check('小土豆可能念的每一个音都有音频（拼音四调 + 同关的字）', () => {
  const audio = read('src/learn/audio.json');
  const missing = new Set();
  for (const syl of syllables) for (const tone of syl.tones) if (!audio[tone]) missing.add(tone);
  for (const ch of chars) if (!audio[ch.speak]) missing.add(ch.speak);
  assert(missing.size === 0, `缺 ${missing.size} 条：${[...missing].slice(0, 5).join(' ')}`);
  return `${syllables.length * 4 + chars.length} 条候选`;
});

section('答错的诊断 feedback.ts');

check('拼读：对上的那一半说明另一半错了', () => {
  const answer = { sm: 'b', ym: 'a' };
  assert(blendHint({ sm: 'b', ym: 'o' }, answer) === BLEND_YM, '韵母错了却说成声母');
  assert(blendHint({ sm: 'p', ym: 'a' }, answer) === BLEND_SM, '声母错了却说成韵母');
  assert(blendHint({ sm: 'p', ym: 'o' }, answer) === null, '两半都错就不要再猜了');
  assert(blendHint(answer, answer) === null, '两半都对不该有提示');
  return null;
});

check('标调：标在哪里与第几声是两种错', () => {
  const answer = { at: 1, tone: 3 };
  assert(toneHint({ at: 0, tone: 3 }, answer) === TONE_MARK, '位置错了却说声调');
  assert(toneHint({ at: 1, tone: 2 }, answer) === TONE_TONE, '声调错了却说位置');
  assert(toneHint({ at: 0, tone: 2 }, answer) === null, '两个都错就不要再猜了');
  return null;
});

check('补过程：第一步对才轮得到第二步', () => {
  assert(stepsHint([1, 5], [2, 3]) === STEP_FIRST, '第一步错了却指向第二步');
  assert(stepsHint([2, 5], [2, 3]) === STEP_SECOND, '第二步错了却没指出来');
  assert(stepsHint([2, 3], [2, 3]) === null, '全对不该有提示');
  return null;
});

check('诊断句都有预生成音频', () => {
  const audio = read('src/learn/audio.json');
  const lines = [
    BLEND_SM, BLEND_YM, TONE_MARK, TONE_TONE, STEP_FIRST, STEP_SECOND,
    BUILD_FIRST, BUILD_SECOND, FAMILY_MISSING, FAMILY_EXTRA, SOUNDS_MISSING, SOUNDS_EXTRA,
    PLACE_TENS, PLACE_ONES, SYL_HEAD, SYL_TAIL, FIND_OTHER,
  ];
  const missing = lines.filter((line) => !audio[line]);
  assert(missing.length === 0, `缺：${missing.join('、')}`);
  return `${lines.length} 句`;
});

section('进度 progress.ts');

const { recordResult, standing, pickTargets, arcFrame, teachTargets, shiftDay, daysBetween, markEntered, unvisitedToday, visitNo, dueUnitsOf, retryOf, dueSoonOf, EMPTY_BOOK } = await import('../src/learn/progress.ts');
const K = 'syl:ba';
const run = (book, correct, day) => recordResult(book, K, correct, day);

check('到期清单跨关收集，且只看日期不看关做到哪了', () => {
  const book = {
    units: {
      'char:天': { state: 'held', seen: 3, right: 3, wrong: 0, last: '2026-01-01', due: '2026-01-11' },
      'char:地': { state: 'solid', seen: 2, right: 2, wrong: 0, last: '2026-01-05', due: '2026-01-08' },
      'char:人': { state: 'learning', seen: 1, right: 1, wrong: 0, last: '2026-01-05', due: '2026-01-06' },
      'syl:ba': { state: 'learning', seen: 1, right: 1, wrong: 0, last: '2026-01-05', due: '2026-01-06' },
    },
    retry: [],
    enteredAt: {},
    visits: {},
  };
  // 天是 held（已牢）但没到期，地还没到期：两科也不能串
  assert(dueUnitsOf(book, 'char', '2026-01-06').join(',') === '人', '6 号的清单不对');
  assert(dueUnitsOf(book, 'char', '2026-01-10').join(',') === '人,地', '把已稳的那批字忘了');
  return null;
});

check('待回炉只接本关的单元，别的关的错题不塞进来', () => {
  const book = { units: {}, retry: ['char:人', 'char:天', 'syl:ba'], enteredAt: {}, visits: {} };
  assert(retryOf(book, ['人', '口'], 'char').join(',') === '人', '待回炉没按池子过滤');
  assert(retryOf(book, ['ba'], 'syl').join(',') === 'ba', '音节没接上');
  assert(retryOf(book, ['ba'], 'char').length === 0, '科目之间串了');
  return null;
});

check('一趟课的首尾取已稳且未到期的单元，且不碰中间段', () => {
  const record = (state, due) => ({ state, seen: 3, right: 3, wrong: 0, last: '2026-01-01', due });
  const book = {
    units: {
      'char:天': record('solid', '2026-01-09'),
      'char:地': record('held', '2026-01-11'),
      'char:人': record('solid', '2026-01-05'),
      'char:口': record('learning', '2026-02-01'),
    },
    retry: [],
    enteredAt: {},
    visits: {},
  };
  const pool = ['天', '地', '人', '口'];
  const frame = arcFrame(book, pool, '2026-01-06', 'char');
  assert(frame.head.length === 1 && frame.tail.length === 1, '首尾没有各取一个');
  assert(frame.head[0] !== frame.tail[0], '首尾取了同一个');
  // 人到期的、口只是在学：都不配定调
  assert(!['人', '口'].includes(frame.head[0]) && !['人', '口'].includes(frame.tail[0]), '拿了到期或在学的当热手');

  const tailOnly = arcFrame(book, pool, '2026-01-06', 'char', false);
  assert(tailOnly.head.length === 0 && tailOnly.tail.length === 1, '待回炉那趟不该再垫热手');

  const scarce = arcFrame(book, ['人', '口'], '2026-01-06', 'char');
  assert(scarce.head.length === 0 && scarce.tail.length === 0, '已稳的不够两个就该什么都不取');
  return null;
});

check('教只讲这趟要考的、还没稳的字，且优先最不熟的', () => {
  const record = (state, seen) => ({ state, seen, right: seen, wrong: 0, last: '2026-01-01', due: '2026-02-01' });
  const book = {
    units: {
      'char:天': record('learning', 3),
      'char:地': record('learning', 1),
      'char:人': record('solid', 5),
    },
    retry: [],
    enteredAt: {},
    visits: {},
  };
  const targets = ['天', '地', '人', '口', '手', '日', '月'];
  const taught = teachTargets(book, targets, 'char', '2026-01-01');
  // 口/手/日/月 没见过（seen 0）→ 先上；天、地 在学得随后；人 已稳不讲
  assert(taught.length === 4, `讲了 ${taught.length} 个（应该 4 个）`);
  assert(!taught.includes('人'), '已稳的字不该再上讲台');
  assert(taught.join('') === '口手日月', `讲的是 ${taught.join('')}`);

  // 轮着来：把这一趟讲过的记成见过一次，下一趟就该轮到别的
  const next = teachTargets(book, targets, 'char', '2026-01-02');
  assert(next.length === 4, '不足 4 个');
  return null;
});

check('一关的字会轮着上讲台：三趟讲完 12 个', () => {
  const chars = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '天', '地'];
  const book = { units: {}, retry: [], enteredAt: {}, visits: {} };
  const taught = new Set();
  for (let pass = 0; pass < 3; pass++) {
    const today = `2026-01-0${pass + 1}`;
    const picked = teachTargets(book, chars, 'char', today);
    assert(picked.length === 4, `第 ${pass + 1} 趟只讲了 ${picked.length} 个`);
    for (const ch of picked) {
      taught.add(ch);
      book.units[`char:${ch}`] = { state: 'learning', seen: 1, right: 1, wrong: 0, last: today, due: '2026-03-01' };
    }
  }
  // 只讲前 4 个字时，这里永远是 4 个；轮着讲才能把一关讲完
  assert(taught.size === 12, `三趟只讲到 ${taught.size} 个`);
  return `${taught.size} 个字`;
});

check('见过次数一样时按天轮着讲，不是每次都讲同一批', () => {
  const chars = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '子', '丑'];
  const book = { units: {}, retry: [], enteredAt: {}, visits: {} };
  for (const ch of chars) {
    book.units[`char:${ch}`] = { state: 'learning', seen: 2, right: 2, wrong: 0, last: '2025-12-31', due: '2026-02-01' };
  }
  const picks = ['2026-01-01', '2026-01-02', '2026-01-03'].map((day) => teachTargets(book, chars, 'char', day));
  const covered = new Set(picks.flat());
  // 一关的字练得一样多时，只按见过次数排会永远并列——那就会天天讲同一批
  assert(covered.size === 12, `三趟只覆盖 ${covered.size} 个`);
  assert(picks[0].join('') !== picks[1].join(''), '两天的批次一样，说明没有轮');
  return picks.map((p) => p.join('')).join(' / ');
});

check('第一次见只算「在学」，不算已稳', () => {
  const b = run(EMPTY_BOOK, true, '2026-01-01');
  const r = b.units[K];
  assert(r.state === 'learning', `状态是 ${r.state}`);
  assert(r.due === '2026-01-02', `到期日是 ${r.due}`);
  return null;
});

check('同一天再做一次不动状态', () => {
  const b = run(EMPTY_BOOK, true, '2026-01-01');
  const again = run(b, true, '2026-01-01');
  const r = again.units[K];
  assert(r.state === 'learning', `状态变成了 ${r.state}`);
  assert(r.seen === 2, `次数是 ${r.seen}`);
  return null;
});

check('隔天还认得 → 已稳；再隔 3 天 → 已牢', () => {
  let b = run(EMPTY_BOOK, true, '2026-01-01');
  b = run(b, true, '2026-01-02');
  assert(b.units[K].state === 'solid', `第二天是 ${b.units[K].state}`);
  assert(b.units[K].due === '2026-01-05', `到期日是 ${b.units[K].due}`);
  b = run(b, true, '2026-01-05');
  assert(b.units[K].state === 'held', `第五天是 ${b.units[K].state}`);
  assert(b.units[K].due === '2026-01-15', `到期日是 ${b.units[K].due}`);
  return null;
});

check('当天连刷两遍不能「学会」', () => {
  let b = EMPTY_BOOK;
  for (let i = 0; i < 5; i++) b = run(b, true, '2026-01-01');
  assert(b.units[K].state === 'learning', `刷了五遍变成 ${b.units[K].state}`);
  return null;
});

check('答错退一档，明天再见', () => {
  let b = run(run(EMPTY_BOOK, true, '2026-01-01'), true, '2026-01-02');
  assert(b.units[K].state === 'solid', '前提不成立');
  b = run(b, false, '2026-01-05');
  assert(b.units[K].state === 'learning', `退档后是 ${b.units[K].state}`);
  assert(b.units[K].due === '2026-01-06', `到期日是 ${b.units[K].due}`);
  assert(b.retry.includes(K), '没有进待回炉');
  const fixed = run(b, true, '2026-01-05');
  assert(!fixed.retry.includes(K), '当天做对了还留在待回炉里');
  return null;
});

check('关的状态按池子的八成算', () => {
  const pool = ['a', 'b', 'c', 'd', 'e'];
  let b = EMPTY_BOOK;
  for (const base of pool.slice(0, 2)) {
    b = recordResult(b, `syl:${base}`, true, '2026-01-01');
    b = recordResult(b, `syl:${base}`, true, '2026-01-02');
  }
  assert(standing(b, pool, 'x', '2026-01-02').state === 'learning', '两个稳就判成已稳');
  for (const base of pool.slice(2, 4)) {
    b = recordResult(b, `syl:${base}`, true, '2026-01-01');
    b = recordResult(b, `syl:${base}`, true, '2026-01-02');
  }
  assert(standing(b, pool, 'x', '2026-01-02').state === 'solid', '四个稳（80%）没判成已稳');
  return null;
});

check('抽题：到期的排在新内容前面', () => {
  let b = recordResult(EMPTY_BOOK, 'syl:a', true, '2026-01-01');
  b = recordResult(b, 'syl:b', true, '2026-01-01');
  const picked = pickTargets(b, ['c', 'd', 'a', 'b'], '2026-01-02', 2);
  assert(picked.join(',') === 'a,b', `抽出来是 ${picked.join(',')}`);
  return null;
});

check('同一科一天点两次：第二次换一关', () => {
  const levels = [{ id: 'lv1' }, { id: 'lv2' }, { id: 'lv3' }];
  let b = markEntered(EMPTY_BOOK, 'lv1', '2026-01-02');
  assert(visitNo(b, 'lv1') === 1, '进关没记遍数');
  const ordered = unvisitedToday(levels, b, '2026-01-02');
  assert(ordered.map((l) => l.id).join(',') === 'lv2,lv3,lv1', `顺序是 ${ordered.map((l) => l.id).join(',')}`);
  b = markEntered(b, 'lv1', '2026-01-02');
  assert(visitNo(b, 'lv1') === 2, '第二遍没累加');
  const tomorrow = unvisitedToday(levels, b, '2026-01-03');
  assert(tomorrow.map((l) => l.id).join(',') === 'lv1,lv2,lv3', '第二天没回到正常顺序');
  return null;
});

check('日期跨度算得对', () => {
  assert(daysBetween('2026-01-01', '2026-01-02') === 1, '隔一天算错');
  assert(shiftDay('2026-01-31', 1) === '2026-02-01', '跨月算错');
  return null;
});

// ---------- 与原始输入对账 ----------

const unitsOfPlan = (plan) =>
  plan.screens.filter((s) => s.kind === 'item').map((s) => s.item.unit ?? s.item.ch ?? s.item.id);

check('同一关再进一遍：题面重抽，不是永远那一批', () => {
  const cases = [
    ['拼音', (seed) => planPy(PINYIN_LEVELS[0], EMPTY, '2026-01-01', seed)],
    ['识字', (seed) => planCharLesson(CHAR_LEVELS[0], EMPTY, '2026-01-01', seed)],
    ['算术', (seed) => planMathLesson(MATH_LEVELS[0], EMPTY, '2026-01-01', seed)],
  ];
  // 识字第一关只有三个词、四个可拼的字：一节课就是这三道题，抽不出第三批来。
  // 「换一批」只在池子比一节课大时才成立，换个关验。
  cases[1] = ['识字', (seed) => planCharLesson(CHAR_LEVELS.find((l) => (pages[l.id] ?? []).length >= 8) ?? CHAR_LEVELS[0], EMPTY, '2026-01-01', seed)];
  for (const [name, planOf] of cases) {
    const once = unitsOfPlan(planOf(11)).join(',');
    const twice = unitsOfPlan(planOf(97)).join(',');
    assert(once !== twice, `${name}: 换一遍还是同一批（${once}）`);
    assert(unitsOfPlan(planOf(11)).join(',') === once, `${name}: 同一遍排两次结果不一致`);
  }
  return null;
});

check('洗牌不打乱「到期优先」', () => {
  let b = recordResult(EMPTY_BOOK, 'syl:x1', true, '2026-01-01');
  for (let seed = 1; seed <= 8; seed++) {
    const picked = pickTargets(b, ['n1', 'n2', 'x1', 'x2'], '2026-01-02', 2, new Set(), 'syl', rng(seed));
    assert(picked.includes('x1'), `seed ${seed}: 到期的 x1 被挤掉了（${picked.join(',')}）`);
  }
  return null;
});

check('到期只剩一个音节时，选项也够六个', () => {
  // 一天的复习可能只有一个音节到期；选项跟着抽题范围缩成一个，这道题等于不存在
  const lone = {
    bank: 'pinyin',
    id: 'review-pinyin',
    title: '复习',
    goal: '',
    pool: ['ba'],
    draw: ['ba'],
    teach: [],
    practice: 1,
    kinds: ['pick'],
  };
  for (let seed = 1; seed <= 20; seed++) {
    const plan = planPy(lone, EMPTY, '2026-01-01', seed);
    const item = plan.screens[0]?.item;
    assert(item && item.kind === 'pick', `没排出选形题：${item?.kind}`);
    assert(item.options.length === 6, `选项只有 ${item.options.length} 个`);
    assert(item.options.includes(item.answer), '答案不在选项里');
    assert(new Set(item.options).size === item.options.length, '选项里有重复');
  }
  return null;
});

check('拼词题：字块里有答案两个字，且一节课不重复拼同一个词', () => {
  let builds = 0;
  for (const level of CHAR_LEVELS) {
    for (let seed = 1; seed <= 5; seed++) {
      const plan = planCharLesson(level, EMPTY, '2026-01-01', seed);
      const words = [];
      for (const screen of plan.screens) {
        if (screen.kind !== 'item' || screen.item.kind !== 'char-build') continue;
        const it = screen.item;
        builds += 1;
        assert(it.chars.length === 2, `${level.id}: 拼的不是两字词`);
        assert(it.chars[0] !== it.chars[1], `${level.id}: 叠字不该出拼词题`);
        assert(it.answer === it.chars.join(''), `${level.id}: answer 与 chars 对不上`);
        assert(it.blocks.length === 6, `${level.id}: 字块 ${it.blocks.length} 个（应 6 个）`);
        assert(new Set(it.blocks).size === it.blocks.length, `${level.id}: 字块有重复`);
        for (const ch of it.chars) assert(it.blocks.includes(ch), `${level.id}: 字块里缺「${ch}」`);
        words.push(it.answer);
      }
      assert(new Set(words).size === words.length, `${level.id}: 一节课里重复拼了同一个词`);
    }
  }
  return `${builds} 道拼词题`;
});

check('词多就以拼词为主，词少就把它当稀缺题型穿插', () => {
  // 第一关只有三个可拼词：仍是「找字为主」，但拼词必须在前面几题就出现
  const first = CHAR_LEVELS[0];
  for (let seed = 1; seed <= 8; seed++) {
    const plan = planCharLesson(first, EMPTY, '2026-01-01', seed);
    const at = plan.screens.findIndex((s) => s.kind === 'item' && s.item.kind === 'char-build');
    assert(at >= 0, '第一关一道拼词都没有');
    const nth = plan.screens.slice(0, at).filter((s) => s.kind === 'item').length;
    assert(nth <= 3, `第一关的拼词出现在第 ${nth + 1} 题（应在前四题）`);
  }

  // 词够的关：拼词应占一半左右。词不够的关以找字为主，那是数据的上限，不该放宽判据
  const pages = read('src/learn/data/pages.json');
  let items = 0;
  let builds = 0;
  for (const level of CHAR_LEVELS) {
    if ((pages[level.id] ?? []).length < Math.ceil(level.practice / 2)) continue;
    for (let seed = 1; seed <= 3; seed++) {
      const plan = planCharLesson(level, EMPTY, '2026-01-01', seed);
      const list = plan.screens.filter((s) => s.kind === 'item');
      items += list.length;
      builds += list.filter((s) => s.item.kind === 'char-build').length;
    }
  }
  assert(builds / items >= 0.45, `词够的关拼词只占 ${((builds / items) * 100).toFixed(0)}%`);
  return `词够的关拼词占 ${((builds / items) * 100).toFixed(0)}%`;
});

check('每题顶上那句话都有音频（它是孩子唯一知道要干什么的通道）', () => {
  const audio = read('src/learn/audio.json');
  const lines = [...Object.values(HINTS), TEACH_HINT, SAY_HINT, WRITE_HINT];
  const missing = lines.filter((line) => !audio[line]);
  assert(missing.length === 0, `缺：${missing.join('、')}`);
  return `${lines.length} 句`;
});

check('孤立音节不出三声题：音源撑不住这个判断', () => {
  let n = 0;
  for (const level of PINYIN_LEVELS) {
    for (let seed = 1; seed <= 8; seed++) {
      const plan = planPy(level, EMPTY, '2026-01-01', seed);
      for (const screen of plan.screens) {
        if (screen.kind !== 'item') continue;
        const it = screen.item;
        n += 1;
        if (it.kind === 'tone') assert(it.answer.tone !== 3, `tone 题出了三声：${it.id}`);
        if (it.kind === 'pick') assert(!String(it.speak).endsWith('3'), `听音选形出了三声：${it.id}`);
      }
    }
  }
  return `${n} 道拼音题`;
});

check('识字的干扰项里没有「同音节异调」的字', () => {
  const baseOf = (ch) => (chars.find((c) => c.ch === ch)?.speak ?? '').replace(/\d$/, '');
  let n = 0;
  for (const level of CHAR_LEVELS) {
    for (let seed = 1; seed <= 6; seed++) {
      const plan = planCharLesson(level, EMPTY, '2026-01-01', seed);
      for (const screen of plan.screens) {
        // 归族题看的是字形（哪些字带这个偏旁），不靠听，声调不参与判断
        if (screen.kind !== 'item' || !screen.item.options || screen.item.kind === 'char-family') continue;
        const it = screen.item;
        const answers = [it.answer];
        const bases = new Set(answers.map(baseOf));
        n += 1;
        for (const option of it.options) {
          if (answers.includes(option)) continue;
          assert(!bases.has(baseOf(option)), `${level.id}: 「${option}」与答案同音节异调，音源分不开`);
        }
      }
    }
  }
  return `${n} 道识字题`;
});

check('复习课一张教卡都不摆', () => {
  const book = {
    units: {
      'char:口': { state: 'learning', seen: 2, right: 1, wrong: 1, last: '2026-01-01', due: '2026-01-02' },
      'char:耳': { state: 'learning', seen: 2, right: 1, wrong: 1, last: '2026-01-01', due: '2026-01-02' },
    },
    retry: [],
    enteredAt: {},
    visits: {},
  };
  const level = reviewLevel('char', book, '2026-01-03');
  assert(level, '有到期的却没有复习课');
  const plan = planCharLesson(level, book, '2026-01-03', 11, false);
  // 先讲再考，测出来的就不是「还认不认得」
  assert(!plan.screens.some((s) => s.kind === 'teach'), '复习课摆了教卡');
  assert(plan.screens.length === 2, `复习课题数 ${plan.screens.length}（应等于到期的 2 个）`);
  return null;
});

check('演示卡：拼音与算术只在第一遍摆，识字每趟都教那几张', () => {
  for (const [name, plan] of [
    ['拼音', planPy(PINYIN_LEVELS[0], EMPTY, '2026-01-01', 11, false)],
    ['算术', planMathLesson(MATH_LEVELS[0], EMPTY, '2026-01-01', 11, false)],
  ]) {
    assert(!plan.screens.some((s) => s.kind === 'teach'), `${name}: 第 2 遍还摆了演示卡`);
  }

  const level = CHAR_LEVELS[0];
  const taughtOf = (plan) => plan.screens.filter((s) => s.kind === 'teach').map((s) => s.card.display[0]);
  const first = planCharLesson(level, EMPTY, '2026-01-01', 11, true);
  const taught1 = taughtOf(first);
  assert(taught1.length >= 3, `第一遍讲了 ${taught1.length} 张卡`);

  // 换一天不换字：词和例句是手写的，讲哪三个字不能跟着「这一趟最不熟」转
  const second = planCharLesson(level, EMPTY, '2026-01-02', 12, true);
  assert(taughtOf(second).join('') === taught1.join(''), `第二遍换了字：${taught1.join('')} → ${taughtOf(second).join('')}`);

  // 整关都稳了就不再上讲台
  const steady = { units: {}, retry: [], enteredAt: {}, visits: {} };
  for (const ch of level.chars) {
    steady.units[`char:${ch}`] = { state: 'held', seen: 5, right: 5, wrong: 0, last: '2026-01-01', due: '2026-02-01' };
  }
  assert(!planCharLesson(level, steady, '2026-01-02', 13, true).screens.some((s) => s.kind === 'teach'), '已稳的关还在讲');
  return `${level.id}：两趟都讲 ${taught1.join('')}；稳了不再讲`;
});

section('回炉与记账');

// 回炉屏的口径在 lesson.ts 里收成一个函数：屏幕的构建在 LessonPage，记账的判定要在这里能测
const { retryScreen } = await vite.ssrLoadModule('/src/learn/lesson.ts');
const { retryChar } = await vite.ssrLoadModule('/src/learn/charLesson.ts');
const { unitKey } = await vite.ssrLoadModule('/src/learn/progress.ts');

check('回炉屏一律不记账：它只在第二击之后排，那一刻答案已经演过一遍', () => {
  const item = { kind: 'char-find', id: 'x', unit: 'char:人', ch: '人', speak: '人', options: ['人', '口', '大'], answer: '人' };
  const screen = retryScreen(item);
  assert(screen.kind === 'item' && screen.item === item, '回炉屏没把这道题摆上去');
  assert(screen.retry === true, '没标成回炉');
  assert(screen.untracked === true, '回炉屏记了账：点对会走同日分支，把单元从 book.retry 洗掉');
  return null;
});

// 反过来钉住 progress.ts 的那半边：正因为同日答对会洗清单，回炉屏才不能记账
check('同日「错、错、对」会把单元从回炉清单洗掉（所以回炉屏不能记账）', () => {
  let book = recordResult(EMPTY_BOOK, K, false, '2026-01-05');
  book = recordResult(book, K, false, '2026-01-05');
  assert(book.retry.includes(K), '答错没进回炉清单');
  book = recordResult(book, K, true, '2026-01-05');
  assert(!book.retry.includes(K), '同日答对没洗清单：这条断言要跟着改');
  const unit = book.units[K];
  assert(unit.state === 'learning' && unit.due === '2026-01-06', '同日答对推了状态或到期日');
  return null;
});

check('换形制不换单元：识字六种题型回炉后判的还是原来那个字', () => {
  const rand = rng(99);
  let seen = 0;
  for (const level of CHAR_LEVELS) {
    for (const screen of planCharLesson(level, EMPTY_BOOK, '2026-01-05', 7 + seen).screens) {
      if (screen.kind !== 'item') continue;
      const item = screen.item;
      if (!String(item.unit).startsWith('char:')) continue;
      const again = retryChar(level, item, rand, `${item.id}-again`);
      assert(
        again.unit === item.unit,
        `回炉漂到别的字上了：${item.kind} ${item.unit} → ${again.kind} ${again.unit}`,
      );
      seen += 1;
    }
  }
  assert(seen > 100, `覆盖太少，只回炉了 ${seen} 题`);
  return `${seen} 题`;
});

check('隔天开场的回炉仍然记账——那是复习，不是课内那一遍', () => {
  const level = PINYIN_LEVELS[0];
  const base = unitKey('syl', level.pool[0]);
  const book = {
    units: { [base]: { state: 'learning', seen: 1, right: 0, wrong: 1, last: '2026-01-05', due: '2026-01-06' } },
    retry: [base],
    enteredAt: {},
    visits: {},
  };
  const plan = planPy(level, book, '2026-01-06', 5, false);
  const screens = plan.screens.filter((s) => s.kind === 'item' && s.item.unit === base);
  assert(screens.length > 0, '回炉的单元没排进这一趟');
  assert(screens.every((s) => !s.untracked), '开场的回炉被标成不记账了：隔天答对就永远推不动');
  return `${screens.length} 屏`;
});

section('拼音：注音与标调演示');

check('注音表：词与拼音对得上，干扰项只差一个音节', () => {
  const words = read('src/learn/data/annotateWords.json').words;
  const pages = read('src/learn/data/pages.json');
  const pagePy = new Map();
  for (const page of Object.values(pages)) for (const w of page) if (!pagePy.has(w.w)) pagePy.set(w.w, w.py);
  for (const row of words) {
    // 词必须在一页词里：那里的音是预生成好的，注音题听的就是它
    assert(pagePy.get(row.w) === row.py, `${row.w} 的拼音与一页词不一致：${row.py} ≠ ${pagePy.get(row.w)}`);
    const syl = row.py.split(' ');
    assert(syl.length === 2, `${row.w} 的拼音不是两个音节：${row.py}`);
    assert(row.wrong.length === 3, `${row.w} 有 ${row.wrong.length} 个干扰项`);
    assert(!row.wrong.includes(row.py), `${row.w} 的干扰项里有正确答案`);
    assert(new Set([row.py, ...row.wrong]).size === 4, `${row.w} 的四个选项有重复`);
    for (const wrong of row.wrong) {
      const w = wrong.split(' ');
      assert(w.length === 2, `${row.w} 的干扰项 ${wrong} 不是两个音节`);
      // 只差一个音节：差两个的一眼就能排除，等于送分
      const same = w.filter((part, i) => part === syl[i]).length;
      assert(same === 1, `${row.w} 的干扰项 ${wrong} 与答案差 ${2 - same} 个音节`);
    }
  }
  return `${words.length} 个词 × 3 个干扰项`;
});

check('注音关：开着、出得来、教卡在题前面', () => {
  const level = PINYIN_LEVELS.find((l) => l.id === 'py-annotate');
  assert(level, '注音关不见了');
  assert(!level.blocked, `注音关还卡着：${level.blocked}`);
  const plan = planPy(level, EMPTY, '2026-01-01', 3);
  const items = plan.screens.filter((s) => s.kind === 'item');
  assert(items.length >= 8, `注音关只出了 ${items.length} 题`);
  for (const screen of items) {
    const item = screen.item;
    assert(item.kind === 'pick', `注音题出成了 ${item.kind}`);
    assert(item.stem, `${item.id} 屏上没有那个词`);
    assert(item.options.length === 4, `${item.id} 有 ${item.options.length} 个选项`);
    assert(item.options.includes(item.answer), `${item.id} 的答案不在选项里`);
    assert(item.hint, `${item.id} 没有自己的题面`);
  }
  const teach = plan.screens.filter((s) => s.kind === 'teach');
  assert(teach.length >= 2, `注音关只给了 ${teach.length} 张教卡`);
  assert(plan.screens.slice(0, teach.length).every((s) => s.kind === 'teach'), '注音关的教卡没排在最前面');
  return `${level.pool.length} 个词，${items.length} 题，${teach.length} 张卡`;
});

check('标调关的教卡把三条规则各演一次', () => {
  const level = PINYIN_LEVELS.find((l) => l.id === 'py-tone');
  const displays = level.teach.map((card) => card.display.join(''));
  const hasA = displays.some((text) => /ā|á|ǎ|à/.test(text));
  // 没 a 标 o 或 e：这条规则在教卡上必须有一个例子
  const noA = displays.some((text) => !/a/.test(text) && /ō|ó|ǒ|ò|ē|é|ě|è/.test(text));
  // iu / ui 标后：调号落在后一个元音上
  const lastVowel = displays.some((text) => /i[uūúǔùú]|[uü][iīíǐì]/.test(text) && /[uūúǔù]/.test(text) && /í|ú|ì|ù|ǐ|ǔ/.test(text));
  assert(hasA, '教卡上没有「有 a 标 a」的例子');
  assert(noA, '教卡上没有「没 a 标 o 或 e」的例子');
  assert(lastVowel, '教卡上没有「iu/ui 标后」的例子');
  for (const card of level.teach) assert(card.note.trim().length > 0, `标调教卡没写这一张在教什么：${card.display.join('')}`);
  return `${level.teach.length} 张卡，三条规则齐`;
});

check('一个音几个字：同音字成组，干扰字是别的音', () => {
  const level = PINYIN_LEVELS.find((l) => l.id === 'py-tochar');
  assert(level, '同音字那一关不见了');
  assert(level.pool.length >= 12, `池子只有 ${level.pool.length} 个音`);
  const byCh = new Map(chars.map((c) => [c.ch, c.py]));
  let n = 0;
  for (let seed = 1; seed <= 3; seed++) {
    for (const screen of planPy(level, EMPTY, '2026-01-01', seed).screens) {
      if (screen.kind !== 'item') continue;
      const item = screen.item;
      assert(item.kind === 'char-sound', `出成了 ${item.kind}`);
      n += 1;
      const sound = item.speak;
      assert(item.answer.length >= 3, `${item.id}：答案只有 ${item.answer.length} 个字`);
      for (const ch of item.answer) assert(byCh.get(ch) === sound, `${item.id}：答案里的 ${ch} 不读 ${sound}`);
      const foils = item.options.filter((ch) => !item.answer.includes(ch));
      assert(foils.length >= 2, `${item.id}：干扰字只有 ${foils.length} 个`);
      for (const ch of foils) assert(byCh.get(ch) !== sound, `${item.id}：干扰字 ${ch} 也读 ${sound}——那题没有答案`);
      for (const ch of item.options) assert(charSet.has(ch), `${item.id}：${ch} 不在字表，上屏是空白`);
    }
  }
  return `${level.pool.length} 个音，${n} 题`;
});

check('四线格：33 个符号都有笔顺，且出题时真用得上', () => {
  const VOWELS = [...'aoeiuü'];
  const MARKS = ['ˉ', 'ˊ', 'ˇ', 'ˋ'];
  const SOUNDS = 'b p m f d t n l g k h j q x zh ch sh r z c s y w'.split(' ');
  // 笔画覆盖的是「会不会写」这件事本身：缺一个字母，那一课就写不了
  for (const symbol of [...VOWELS, ...MARKS, ...SOUNDS]) {
    const strokes = letterStrokesOf(symbol);
    assert(strokes, `没有「${symbol}」的笔顺`);
    assert(strokes.length >= 1 && strokes.length <= 8, `「${symbol}」有 ${strokes.length} 笔`);
    for (const stroke of strokes) {
      assert(stroke.length >= 2, `「${symbol}」有一笔只有 ${stroke.length} 个点`);
      for (const [x, y] of stroke) assert(x >= 0 && x <= 100 && y >= 0 && y <= 100, `「${symbol}」的笔画出格了：${x},${y}`);
    }
  }
  // 单韵母只在中格（ü 的两点在上格，是它自己的样子）：写到别的格里，教的就是错的写法
  for (const symbol of ['a', 'o', 'e', 'u']) {
    const ys = letterStrokesOf(symbol).flat().map(([, y]) => y);
    assert(Math.min(...ys) >= 30 && Math.max(...ys) <= 70, `「${symbol}」写到了中格外面`);
  }
  // 出题侧要能取到：拼读题写声母，标调题写调号
  const blend = PINYIN_LEVELS.find((l) => l.id === 'py-blend');
  const misses = new Set();
  for (const base of blend.pool) {
    const syl = SYLLABLES.find((s) => s.base === base);
    if (syl.sm && !letterStrokesOf(syl.sm)) misses.add(syl.sm);
  }
  assert(misses.size === 0, `这些声母没有笔顺：${[...misses].join(' ')}`);
  return `${Object.keys(LETTER_STROKES).length} 个符号`;
});

check('听清它：对立对成表，每对只差一个特征', () => {
  const kindOf = (a, b) => {
    const x = SYLLABLES.find((s) => s.base === a);
    const y = SYLLABLES.find((s) => s.base === b);
    if (x.sm !== y.sm && x.ym === y.ym) return ['zh', 'z', 'ch', 'c', 'sh', 's'].includes(x.sm) ? '平翘舌' : 'n/l';
    if (x.sm === y.sm && x.ym !== y.ym) return '前后鼻音';
    return null;
  };
  const pairs = new Map();
  for (const s of SYLLABLES) {
    for (const other of contrastOf(s.base)) {
      const key = [s.base, other].sort().join('|');
      const kind = kindOf(s.base, other);
      assert(kind, `${s.base} 与 ${other} 差的不是一个特征`);
      pairs.set(key, kind);
    }
  }
  const tally = {};
  for (const kind of pairs.values()) tally[kind] = (tally[kind] ?? 0) + 1;
  for (const kind of ['平翘舌', 'n/l', '前后鼻音']) {
    assert((tally[kind] ?? 0) >= 8, `${kind} 只有 ${tally[kind] ?? 0} 对，撑不起一关`);
  }
  return Object.entries(tally).map(([k, n]) => `${k} ${n} 对`).join('，');

  // 出题侧：四张牌同一个调，每一个都与答案差一个特征
});
check('听清它：出得来，每张牌与答案只差一个特征且同调', () => {
  const level = PINYIN_LEVELS.find((l) => l.id === 'py-contrast');
  assert(level, '听清它那一关不见了');
  assert(level.pool.length >= 100, `池子只有 ${level.pool.length} 个音节`);
  const marks = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ';
  const toneOf = (text) => [...text].filter((ch) => marks.includes(ch)).join('');
  const toneOfMark = (text) => text.normalize('NFD').replace(/[^\u0300-\u036f]/g, '');
  const bare = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let n = 0;
  let cards = 0;
  for (let seed = 1; seed <= 4; seed++) {
    for (const screen of planPy(level, EMPTY, '2026-01-01', seed).screens) {
      if (screen.kind !== 'item') continue;
      const item = screen.item;
      n += 1;
      assert(item.kind === 'pick', `出成了 ${item.kind}`);
      // 两张牌的题一个听不出的孩子也有一半概率点对：少于三张就等于抛硬币
      assert(item.options.length >= 3, `${item.id} 只摆了 ${item.options.length} 张牌`);
      cards += item.options.length;
      assert(item.options.includes(item.answer), `${item.id} 的答案不在牌里`);
      // 调一致：调一变，靠调就能排除，考不到声母韵母
      const tone = toneOf(item.answer);
      assert(item.options.every((option) => toneOf(option) === tone), `${item.id}：四张牌调不同`);
      // 每张牌与答案只差一个特征：声母换掉韵母不动，或韵母换掉声母不动
      const wa = bare(item.answer);
      const sm = (x) => x.replace(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/, '');
      const wantSm = wa.slice(0, wa.length - sm(wa).length);
      for (const option of item.options) {
        if (option === item.answer) continue;
        const a = bare(option);
        const sameYm = sm(a) === sm(wa);
        const sameSm = a.slice(0, a.length - sm(a).length) === wantSm;
        assert(sameYm !== sameSm, `${item.id}：${a} 与 ${wa} 不是只差一个特征`);
      }
    }
  }
  return `${level.pool.length} 个音节，${n} 题共 ${cards} 张牌`;
});

section('英语 enScenes.json');

const enLevels = read('src/learn/data/enScenes.json');
const enLines = enLevels.flatMap((level) => level.lines.map((line) => ({ ...line, level: level.id })));

check('一关一个场合，每关三句三接', () => {
  // 关数只保证「撑得住每天一关」：少于两周的存量，第二周就开始断粮
  assert(enLevels.length >= 14, `只排了 ${enLevels.length} 关，撑不住两周`);
  for (const level of enLevels) {
    assert(level.lines.length === 3, `${level.id} 有 ${level.lines.length} 句`);
    assert(level.turns.length === 3, `${level.id} 有 ${level.turns.length} 轮对话`);
    // 三句各听清一次、各接一次：practice 就是这么来的，不是随手写的一个数
    assert(level.practice === level.lines.length * 2, `${level.id} 的 practice 是 ${level.practice}`);
    for (const line of level.lines) assert(line.when && line.when.length > 1, `${level.id} 的「${line.text}」没写这一句干什么用`);
    for (const line of level.lines) assert(!/[\u4e00-\u9fff]/.test(line.text), `${level.id} 的句子有中文：${line.text}`);
  }
  return `${enLevels.length} 关 / ${enLines.length} 句`;
});

check('一句只属于一个场合', () => {
  const seen = new Map();
  for (const level of enLevels) {
    for (const line of level.lines) {
      const at = seen.get(line.text);
      assert(!at || at === level.id, `「${line.text}」同时在 ${at} 与 ${level.id}`);
      seen.set(line.text, level.id);
    }
  }
  return `${seen.size} 句不重`;
});

check('每句都有两个只差一点的近邻，各带一句诊断', () => {
  for (const level of enLevels) {
    for (const line of level.lines) {
      assert(line.near.length === 2, `${level.id}／${line.text} 有 ${line.near.length} 个近邻`);
      const all = new Set([line.text]);
      for (const near of line.near) {
        assert(near.text !== line.text, `${level.id}／${line.text} 的近邻就是它自己`);
        assert(!all.has(near.text), `${level.id}／${line.text} 的近邻重复：${near.text}`);
        all.add(near.text);
        // 差在哪必须有人写：机器算不出「孩子会把哪两个音听混」
        assert(near.why && near.why.length >= 2, `${level.id}／${near.text} 没有诊断句`);
        assert(!/[\u4e00-\u9fff]/.test(near.text), `${level.id} 的近邻有中文：${near.text}`);
      }
    }
  }
  return `${enLines.length} 句 × 2 个近邻`;
});

check('每句都有一轮对话，问的那句不是它自己', () => {
  for (const level of enLevels) {
    for (const line of level.lines) {
      const turns = level.turns.filter((turn) => turn.answer === line.text);
      assert(turns.length === 1, `${level.id}／${line.text} 有 ${turns.length} 轮对话`);
      const turn = turns[0];
      assert(turn.ask !== turn.answer, `${level.id}／${line.text} 的问与答是同一句`);
      assert(!/[\u4e00-\u9fff]/.test(turn.ask), `${level.id} 的问句有中文：${turn.ask}`);
    }
    for (const turn of level.turns) {
      assert(level.lines.some((line) => line.text === turn.answer), `${level.id} 的「${turn.answer}」不是这一关要教的话`);
    }
  }
  return `${enLevels.length * 3} 轮`;
});

check('英语句子都有音频，且不是中文嗓子念的', () => {
  const lines = collectLines(new URL('../', import.meta.url));
  const missing = [];
  const wrongVoice = [];
  for (const level of enLevels) {
    const said = [
      ...level.lines.flatMap((line) => [line.text, ...line.near.map((near) => near.text)]),
      ...level.turns.map((turn) => turn.ask),
    ];
    for (const text of said) {
      if (!audio[text]) missing.push(text);
      const line = lines.get(text);
      if (typeof line === 'string' || line?.voice !== EN_VOICE) wrongVoice.push(text);
    }
  }
  assert(missing.length === 0, `缺音频：${[...new Set(missing)].join('，')}（跑 npm run audio）`);
  assert(wrongVoice.length === 0, `没有自带英文音色：${[...new Set(wrongVoice)].join('，')}`);
  return `${enLevels.length} 关全部有声音`;
});

check('英语不验发音：全程没有麦克风、没有录音', () => {
  const say = readFileSync('src/pages/Lesson2/EnSay.tsx', 'utf8');
  const page = readFileSync('src/pages/Lesson2/LessonPage.tsx', 'utf8');
  for (const [file, body] of [
    ['EnSay', say],
    ['LessonPage', page],
  ]) {
    for (const banned of ['getUserMedia', 'MediaRecorder', 'AudioContext', 'SpeechRecognition']) {
      assert(!body.includes(banned), `${file} 里出现了 ${banned}：这一科不验发音`);
    }
  }
  // 没有程序在听，屏上就不许装作在听：麦克风的图标与「我在听」的字样一并禁掉
  assert(!say.includes('mic') && !say.includes('Mic'), '说那一屏还留着麦克风');
  return '说那一屏：只有示范音与两句字';
});

check('英中同屏：题面与跟读句都带中文，三条回声一个汉字都没有', () => {
  const say = readFileSync('src/pages/Lesson2/EnSay.tsx', 'utf8');
  assert(say.includes('ensay__linetext') && say.includes('{text}'), '说那一屏没把要跟的那句摆成字');
  assert(say.includes('ensay__zh') && say.includes('{zh}'), '说那一屏没给跟读句配中文');
  assert(say.includes('ensay__askzh') && say.includes('{askZh}'), '说那一屏没给问句配中文');
  // 题面必须站在纸上：它只活在顶栏，孩子就得先把三条声音背下来再比
  const hear = readFileSync('src/pages/Lesson2/EnHear.tsx', 'utf8');
  assert(hear.includes('enhear__ask') && hear.includes('{ask}'), '听清 / 听懂没把题面摆上纸');
  assert(hear.includes('enhear__zh') && hear.includes('{askZh}'), '题面牌没有中文');
  // 选项上一出字，这道题就变成读题，耳朵可以放假；出了中文，答案直接写在脸上
  const options = hear.slice(hear.indexOf('item.options.map('), hear.indexOf('</div>', hear.indexOf('item.options.map(')));
  assert(options.length > 100, '找不到选项那一段');
  for (const word of ['zh', 'ask', 'linetext', 'say']) {
    assert(!options.includes(`{${word}`), `选项上摆出了 ${word}`);
  }
  for (const line of enLines) assert(typeof line.text === 'string' && line.text.length > 1, '句子是空的');
  return `${enLines.length} 句：题面带中英，回声不带`;
});

check('每句都有中文，且中文的每个字都在这套字形里', () => {
  const covered = new Set(read('src/learn/data/fontCoverage.json'));
  const missing = new Set();
  let n = 0;
  for (const level of enLevels) {
    for (const line of level.lines) {
      n += 1;
      assert(line.zh && line.zh.length >= 1, `${level.id}／${line.text} 没有中文`);
      assert(!/[a-zA-Z]/.test(line.zh), `${level.id}／${line.text} 的中文里混着字母：${line.zh}`);
      // 一屏两种笔比不写更糟：译文用字必须在字形子集里（跑 npm run font）
      for (const ch of line.zh) if (!covered.has(ch)) missing.add(ch);
    }
    for (const turn of level.turns) {
      n += 1;
      assert(turn.zh && turn.zh.length >= 1, `${level.id}／${turn.ask} 没有中文`);
      assert(!/[a-zA-Z]/.test(turn.zh), `${level.id}／${turn.ask} 的中文里混着字母：${turn.zh}`);
      for (const ch of turn.zh) if (!covered.has(ch)) missing.add(ch);
    }
  }
  assert(missing.size === 0, `缺字形：${[...missing].join(' ')}（跑 npm run font）`);
  return `${n} 句译文 / 全部在字形子集内`;
});

check('中文译文有音频，且不是英文嗓子念的', () => {
  const lines = collectLines(new URL('../', import.meta.url));
  const said = [...new Set(enLevels.flatMap((level) => [
    ...level.lines.map((line) => line.zh),
    ...level.turns.map((turn) => turn.zh),
  ]))];
  const missing = said.filter((zh) => !audio[zh]);
  assert(missing.length === 0, `缺音频：${missing.join('，')}`);
  const wrong = said.filter((zh) => {
    const line = lines.get(zh);
    return typeof line !== 'string';
  });
  assert(wrong.length === 0, `这些中文被换成了英文嗓子：${wrong.join('，')}`);
  return `${said.length} 条`;
});

check('这一科不再有图：数据里没有画图的字段，页面里没有画的组件', () => {
  const raw = readFileSync('src/learn/data/enScenes.json', 'utf8');
  for (const key of ['"pic"', '"obj"', '"color"', '"size"', '"letter"']) {
    assert(!raw.includes(key), `英语数据里还留着 ${key}`);
  }
  const page = readFileSync('src/pages/Lesson2/LessonPage.tsx', 'utf8');
  assert(!page.includes('@/components/Pics'), '英语的题面还挂着图');
  assert(!page.includes('EnBoard'), '旧的四张图牌还在');
  return '无图';
});

section('英语出题 enPlan.ts');

check('一趟：三句各听清一次、各接一次，前后各一次说', () => {
  for (const level of enLevels) {
    for (let seed = 1; seed <= 20; seed++) {
      const plan = planEnLesson(level, EMPTY, '2026-01-01', seed);
      const items = plan.screens.filter((s) => s.kind === 'item').map((s) => s.item);
      const ear = items.filter((item) => item.kind === 'en-ear');
      const turn = items.filter((item) => item.kind === 'en-turn');
      const say = items.filter((item) => item.kind === 'en-say');
      assert(ear.length === 3 && turn.length === 3, `${level.id} seed ${seed}：听清 ${ear.length}、接话 ${turn.length}`);
      assert(say.length === 5, `${level.id} seed ${seed}：说了 ${say.length} 次（教三句 + 收两句）`);
      // 说那几屏不判对错：没有语音识别，自评不是测量，不能进分母
      for (const screen of plan.screens.filter((s) => s.kind === 'item' && s.item.kind === 'en-say')) {
        assert(screen.untracked, `${screen.item.id} 这一屏在记分`);
      }
      assert(plan.judged === 6, `${level.id} judged ${plan.judged}`);
      // 听清与接话考的是同一批三句：听清了才轮得到它接
      const heard = [...new Set(ear.map((item) => item.answer))].sort().join('|');
      assert(heard === [...new Set(turn.map((item) => item.answer))].sort().join('|'), `${level.id} 听清与接话不是同一批句子`);
    }
  }
  return `${enLevels.length} 关 × 20 个种子`;
});

check('每题：答案在场且只一个；听清的三条就是正句加两个近邻', () => {
  let n = 0;
  for (const level of enLevels) {
    for (let seed = 1; seed <= 20; seed++) {
      for (const screen of planEnLesson(level, EMPTY, '2026-01-01', seed).screens) {
        if (screen.kind !== 'item' || screen.item.kind === 'en-say') continue;
        const item = screen.item;
        n += 1;
        assert(new Set(item.options).size === item.options.length, `${item.id} 场上有两条一样的`);
        assert(item.options.filter((text) => text === item.answer).length === 1, `${item.id} 答案在场上出现了不止一次`);
        const line = level.lines.find((row) => row.text === item.answer);
        if (item.kind === 'en-ear') {
          assert(item.options.length === 3, `${item.id} 摆了 ${item.options.length} 条`);
          // 三条必须是「正句 + 它的两个近邻」：差一个音才叫听清，差一个词就不叫
          const near = item.options.filter((text) => text !== item.answer);
          for (const text of near) assert(line.near.some((row) => row.text === text), `${item.id} 的干扰项不是近邻：${text}`);
          for (const text of near) assert(item.why[text], `${item.id} 的近邻 ${text} 没有诊断句`);
        } else {
          const want = level.lines.map((row) => row.text).sort().join('|');
          assert([...item.options].sort().join('|') === want, `${item.id} 的选项不是这一关的三句`);
          assert(item.ask !== item.answer, `${item.id} 的问与答是同一句`);
        }
      }
    }
  }
  return `${n} 道题`;
});

check('回炉换动作：听清变接话，接话变听清', () => {
  for (const level of enLevels) {
    for (const screen of planEnLesson(level, EMPTY, '2026-01-01', 3).screens) {
      if (screen.kind !== 'item' || screen.item.kind === 'en-say') continue;
      const again = retryEn(level, screen.item, seedRng(5), `${screen.item.id}-r`);
      assert(again.kind !== 'en-say', '回炉退回成说那一屏');
      assert(again.answer === screen.item.answer, '回炉换了句子');
      assert(again.kind !== screen.item.kind, '回炉还是同一种题');
      assert(again.options.includes(again.answer), '回炉的答案不在场上');
    }
  }
  return null;
});

check('答错只说差在哪，不说答案', () => {
  for (const level of enLevels) {
    for (const line of level.lines) {
      for (const near of line.near) {
        const hint = near.why;
        assert(hint && !hint.includes(line.text), `${level.id}／${line.text} 的诊断里写着答案`);
      }
    }
  }
  const level = enLevels[0];
  const item = planEnLesson(level, EMPTY, '2026-01-01', 2).screens
    .filter((s) => s.kind === 'item' && s.item.kind === 'en-ear')
    .map((s) => s.item)[0];
  const wrongText = item.options.find((text) => text !== item.answer);
  const hint = enHint(item, wrongText);
  assert(hint && !hint.includes(item.answer), `听清题的诊断写着答案：${hint}`);
  // 说不出差在哪时宁可不说，也不能编一句
  assert(enHint(item, item.answer) === undefined || enHint(item, item.answer) === null || typeof enHint(item, item.answer) === 'string', '诊断的返回形状不对');
  return '差在哪说得出口，答案不出口';
});

check('说那一屏教的就是这一轮：问句一起摆出来，听懂才有得考', () => {
  for (const level of enLevels) {
    const says = planEnLesson(level, EMPTY, '2026-01-01', 7).screens
      .filter((s) => s.kind === 'item' && s.item.kind === 'en-say')
      .map((s) => s.item);
    for (const item of says) {
      const turn = level.turns.find((row) => row.answer === item.speak);
      assert(turn, `${level.id}／${item.speak} 没有那一轮对话`);
      assert(item.ask === turn.ask, `${level.id}／${item.speak} 说屏上摆的不是这一轮的问句`);
    }
    // 听懂要接的那一句，问句必须在「说」里出现过：没出现过的问句，孩子只能猜
    const asked = new Set(says.map((item) => item.ask));
    for (const turn of level.turns) {
      assert(asked.has(turn.ask), `${level.id}：听懂要接「${turn.ask}」，这一轮没在说屏上教过`);
    }
  }
  return `${enLevels.length} 关：三问三答都在说屏上出现过`;
});

section('英语复习');

check('复习跨关收齐到期的句子，回原场景取近邻', () => {
  const due = ['Hello.', 'Sorry.', 'Two.'];
  const book = { units: {}, retry: [], enteredAt: {}, visits: {} };
  for (const text of due) book.units[`en:${text}`] = { state: 'learning', seen: 2, right: 1, wrong: 1, last: '2026-01-01', due: '2026-01-01' };

  const level = reviewLevel('en', book, '2026-01-02');
  assert(level, '没有复习课');
  assert(unitsOfEn(level).sort().join('|') === [...due].sort().join('|'), `复习收的是 ${unitsOfEn(level).join('，')}`);

  const plan = planEnLesson(level, book, '2026-01-02', 3);
  const items = plan.screens.filter((s) => s.kind === 'item').map((s) => s.item);
  assert(items.length >= 6, `复习只出了 ${items.length} 屏`);
  for (const item of items) {
    if (item.kind === 'en-say') continue;
    assert(item.options.includes(item.answer), `${item.id} 的答案不在场上`);
    assert(new Set(item.options).size === item.options.length, `${item.id} 场上有两条一样的`);
  }
  // 复习课不教：没有教的那几屏
  assert(!planEnLesson(level, book, '2026-01-02', 3).screens.some((s) => s.kind === 'item' && s.item.kind === 'en-say' && s.item.teach), '复习课还在教');
  return `${due.length} 句到期，出了 ${items.length} 屏`;
});

section('答对之后那一拍 sayBeat.ts');

const { sayBeatOf } = await vite.ssrLoadModule('/src/learn/sayBeat.ts');
const { readFileSync: readSource } = await import('node:fs');

/** 把四科真实出题里的题名扔下来：这一拍要判的是真实形状，不是手写的对象字面量 */
const beatItems = (() => {
  const items = [];
  const push = (plan) => {
    for (const screen of plan.screens) if (screen.kind === 'item') items.push(screen.item);
  };
  CHAR_LEVELS.forEach((level, i) => push(planCharLesson(level, EMPTY_BOOK, '2026-01-05', 100 + i)));
  MATH_LEVELS.forEach((level, i) => push(planMathLesson(level, EMPTY_BOOK, '2026-01-05', 200 + i)));
  PINYIN_LEVELS.forEach((level, i) => push(planPy(level, EMPTY_BOOK, '2026-01-05', 300 + i, false)));
  enLevels.forEach((level, i) => push(planEnLesson(level, EMPTY_BOOK, '2026-01-05', 400 + i)));
  return items;
})();

check('选形、找字、指图都有这一拍；归族、标调、位值、拼词没有', () => {
  const want = new Set([
    'pick', 'blend', 'char-find', 'char-flash', 'char-near', 'char-compose',
    'math-fill', 'math-pair', 'math-steps',
  ]);
  const noWant = new Set(['char-family', 'tone', 'math-place', 'char-build', 'math-model']);
  const seen = new Map();
  for (const item of beatItems) {
    const beat = sayBeatOf(item);
    if (!seen.has(item.kind)) seen.set(item.kind, 0);
    seen.set(item.kind, seen.get(item.kind) + 1);
    if (want.has(item.kind)) assert(beat, `${item.kind} 没摆这一拍`);
    if (noWant.has(item.kind)) assert(!beat, `${item.kind} 摆不起这一拍（一句话念不清它做对了什么）`);
  }
  for (const kind of want) assert(seen.has(kind), `真实出题里没抽到 ${kind}，这条覆盖是假的`);
  for (const kind of noWant) assert(seen.has(kind), `真实出题里没抽到 ${kind}，这条覆盖是假的`);
  return `${seen.size} 种题型，${beatItems.length} 题`;
});

check('这一拍念的每一句都有音频；屏幕上的字不为空', () => {
  const missing = [];
  for (const item of beatItems) {
    const beat = sayBeatOf(item);
    if (!beat) continue;
    assert(beat.lines.length > 0 && beat.lines.every((line) => line.trim().length > 0), `${item.kind} 的牌上是空的`);
    if (beat.speak !== null) assert(audio[beat.speak], `${item.kind} 要念的「${beat.speak}」没音频`);
    if (beat.speak === null) missing.push(item.kind);
  }
  assert(missing.includes('math-steps'), '凑十那一拍的算式不见了');
  return `${beatItems.length} 题；算术的算式牌留空是已知的`;
});

check('这一拍不记账：sayIt 里不许出现 remember', () => {
  const source = readSource('src/pages/Lesson2/LessonPage.tsx', 'utf8');
  const head = source.indexOf('const sayIt = useCallback(');
  assert(head > 0, '找不到 sayIt');
  const body = source.slice(head, source.indexOf('}, [say, sayBeat', head));
  assert(body.length > 100, 'sayIt 的范围切错了');
  assert(!body.includes('remember'), 'sayIt 里记了账：这一拍就成了考试题的第三问');
  return null;
});

section('出口 exit.ts');

const { exitShown } = await vite.ssrLoadModule('/src/learn/exit.ts');

/** 每一道真实题目都当一屏，逐个判：这一屏的出口什么时候开 */
const exitStates = (over) => ({
  phase: 'right',
  writing: false,
  nextReady: true,
  replayDone: false,
  heardAll: false,
  ...over,
});

check('答对了、花开完了，就有出口——二十种题型一视同仁', () => {
  const seen = new Set();
  for (const item of beatItems) {
    const screen = { kind: 'item', item, index: 0, retry: false };
    seen.add(item.kind);
    assert(exitShown(exitStates({ screen })), `${item.kind}：答对了却没有「往下」`);
  }
  assert(exitShown(exitStates({ screen: { kind: 'teach', card: null, index: 0 } })), '教屏听完却没有「往下」');
  return `${seen.size} 种题型`;
});

check('出口不被第二拍扣着：它拿不到「该你了」这件事', () => {
  const source = readSource('src/learn/exit.ts', 'utf8');
  const body = source.slice(source.indexOf('export function exitShown')).replaceAll('heardAll', '');
  assert(body.length > 100, 'exit.ts 的范围切错了');
  for (const field of ['sayBeat', 'beat', 'heard', 'picked', 'written']) {
    assert(!body.includes(field), `出口的判定里读了 ${field}：第二拍又成了钥匙`);
  }
  return null;
});

check('描红占着纸的时候不放出口：写完才是下一拍', () => {
  for (const item of beatItems) {
    const screen = { kind: 'item', item, index: 0, retry: false };
    assert(!exitShown(exitStates({ screen, writing: true })), `${item.kind}：描红还在纸上就放出口`);
  }
  return null;
});

check('教屏与跟读屏：这一屏的话播完才放行', () => {
  const teach = { kind: 'teach', card: null, index: 0 };
  assert(!exitShown(exitStates({ screen: teach, phase: 'idle' })), '教屏还没听完就有出口');
  assert(exitShown(exitStates({ screen: teach, phase: 'idle', heardAll: true })), '教屏听完了没有出口');
  const enSay = beatItems.find((item) => item.kind === 'en-say') ?? { kind: 'en-say' };
  const screen = { kind: 'item', item: enSay, index: 0, retry: false };
  assert(!exitShown(exitStates({ screen, phase: 'idle' })), '跟读屏还没听完就有出口');
  assert(exitShown(exitStates({ screen, phase: 'idle', heardAll: true })), '跟读屏听完了没有出口');
  return null;
});

section('收尾那句话');

check('「明天还会见到」只取这一科，不串味', () => {
  const book = { units: {}, retry: [], enteredAt: {}, visits: {} };
  const rec = (due) => ({ state: 'learning', seen: 2, right: 1, wrong: 1, last: '2026-01-01', due });
  // 四科都有明天到期的：收尾只能看见自己那一科
  for (const ch of ['人', '我', '一']) book.units[`char:${ch}`] = rec('2026-01-02');
  for (const syl of ['ba1', 'ma2']) book.units[`syl:${syl}`] = rec('2026-01-02');
  for (const t of ['a ball', 'two cars']) book.units[`en:${t}`] = rec('2026-01-02');
  book.units['math:carry20-1'] = rec('2026-01-02');
  // 后天到期的：不该出现在明天那一句里
  book.units['char:天'] = rec('2026-01-05');

  const char = dueSoonOf(book, 'char', '2026-01-01');
  const en = dueSoonOf(book, 'en', '2026-01-01');
  const syl = dueSoonOf(book, 'syl', '2026-01-01');
  const math = dueSoonOf(book, 'math', '2026-01-01');

  assert(char.join('') === '人我一', `识字取到的是 ${char.join(' ')}`);
  assert(en.join('|') === 'a ball|two cars', `英语取到的是 ${en.join('|')}`);
  assert(syl.length === 2, `拼音取到 ${syl.length} 个`);
  assert(math.length === 1, `算术取到 ${math.length} 个`);
  // 英语不再恒空：以前 kind==='en' 掉进 return []，收尾屏永远列不出英语句子
  assert(en.length > 0, '英语的到期句子取不到（四科的账串在一起了）');
  assert(dueSoonOf(book, 'char', '2026-01-01', 2).length === 2, 'limit 不生效');
  return `识字 ${char.join('')} / 英语 ${en.join(' ')}`;
});

section('给家长的那一句 summary.ts');

check('每一句诊断都有家长版说法', () => {
  // 真实的诊断句从判定内核里取：加一句诊断忘了配词，这一句就会指不出方向
  const seen = new Set([
    BLEND_SM, BLEND_YM, TONE_MARK, TONE_TONE, STEP_FIRST, STEP_SECOND,
    BUILD_FIRST, BUILD_SECOND, FAMILY_MISSING, FAMILY_EXTRA, SOUNDS_MISSING, SOUNDS_EXTRA,
    PLACE_TENS, PLACE_ONES, SYL_HEAD, SYL_TAIL, FIND_OTHER,
    blendHint({ sm: 'x', ym: 'y' }, { sm: 'x', ym: 'z' }),
    toneHint({ at: 0, tone: 1 }, { at: 1, tone: 2 }),
    stepsHint([1, 2], [3, 4]),
    stepsHint([3, 2], [3, 4]),
    buildHint(['a', 'b'], ['a', 'c']),
    buildHint(['a', 'c'], ['a', 'c']),
    familyHint(1, 0),
    soundsHint(0, 1),
    placeHint([1, 2], 1, 3),
    syllableHint('zhi1', 'zi1'),
    syllableHint('ban', 'bang'),
    syllableHint('ma1', 'ma2'),
    '再试一次',
  ].filter(Boolean));
  // 英语的四种差一块，从真题里拿
  // 英语的诊断是数据里手写的整句中文（「少听了一个 don't」），家长直接读得懂，
  // 不走这张映射表——硬塞进来只会多一层翻译
  const missing = [...seen].filter((hint) => !(hint in PARENT_WORD));
  assert(missing.length === 0, `没配家长版说法：${missing.join('、')}`);
  return `${seen.size} 句`;
});

check('家长那一句在四种处境下都成立', () => {
  const base = { planned: 12, judged: 12, taught: 6, wrong: 0, topHint: null, due: 3, done: true };
  const perfect = parentLine(base);
  assert(perfect.includes('12 题') && perfect.includes('3 块'), `一次没卡时说得不对：${perfect}`);

  const oneMiss = parentLine({ ...base, wrong: 1, topHint: TONE_TONE });
  assert(oneMiss.includes('声调') && !oneMiss.includes('都卡'), `只错一次不该说「都」：${oneMiss}`);

  const many = parentLine({ ...base, wrong: 4, topHint: TONE_TONE });
  assert(many.includes('4 次') && many.includes('都卡在声调上'), `多次错时说得不对：${many}`);

  const vague = parentLine({ ...base, wrong: 2, topHint: '再试一次' });
  assert(!vague.includes('卡在') && !vague.includes('undefined'), `无名词不该硬编：${vague}`);

  // 中途离开：说的是「看了几张卡、做了几道题」，没有「屏」这个单位
  const left = parentLine({ ...base, done: false, judged: 4 });
  assert(left.includes('看了 6 张卡') && left.includes('做了 4 道题') && left.includes('12'), `中途离开说得不对：${left}`);
  assert(!left.includes('屏'), `中途离开还在说「屏」：${left}`);

  const idle = parentLine({ ...base, judged: 0, wrong: 0 });
  assert(idle.includes('示范'), `只看了示范时说得不对：${idle}`);
  return perfect;
});

check('分母只数题：加教卡不改走完率的口径', () => {
  // 同一个孩子、同样的行为，只是课程多了三张卡：句子里只该多出「看了 3 张卡」
  const a = parentLine({ planned: 12, judged: 9, taught: 3, wrong: 1, topHint: TONE_TONE, due: 2, done: false });
  const b = parentLine({ planned: 12, judged: 9, taught: 6, wrong: 1, topHint: TONE_TONE, due: 2, done: false });
  assert(a.replace('3 张卡', 'X') === b.replace('6 张卡', 'X'), `教卡变动改变了别的口径：${a} / ${b}`);
  assert(a.includes('9 道题') && b.includes('9 道题'), '分母里混进了教卡');
  return a;
});

check('词里的声调题在页面里两头都接上了', () => {
  // 题库里有、页面里没分支，孩子就永远碰不到它；没有判定落点就永远判不了对
  const page = readFileSync(new URL('../src/pages/Lesson2/LessonPage.tsx', import.meta.url), 'utf8');
  assert(page.includes("screen.item.kind === 'tone-word'"), '没有渲染分支');
  assert(page.includes('ToneWordBoard'), '没有题面');
  assert(page.includes('pickToneWord'), '没有判定落点');
  return '分支 / 题面 / 判定 都在';
});

check('读一页要证据：指认对了才开花', () => {
  const src = readFileSync(new URL('../src/pages/Lesson2/TeachBack.tsx', import.meta.url), 'utf8');
  // 原卡上写着正确答案：指认时还摆着，这一拍就变成送分
  assert(src.includes("phase !== 'pick'"), '指认时原卡还摆在屏上');
  assert(src.includes('onJudge?.(true)') && src.includes('onJudge?.(false)'), '指认结果没有记账');
  assert(src.includes('win(true)') && src.includes('win(false)'), '开花没有跟指认绑定');
  return '不摆原卡 / 记账 / 开花 都对上了';
});

section('与原始输入对账');

check('字表与教材识字表一致', () => {
  const raw = '.scratch/教材/shizi.json';
  if (!existsSync(raw)) return '跳过（原始输入已清理，入库数据为准）';
  const source = new Set(read(raw).uniq);
  const missing = chars.filter((c) => !source.has(c.ch)).map((c) => c.ch);
  assert(missing.length === 0, `字表里有教材没有的字：${missing.join('')}`);
  const dropped = [...source].filter((ch) => !chars.some((c) => c.ch === ch));
  assert(dropped.length === 0, `教材里有字表没收录的字：${dropped.join('')}`);
  return `${source.size} 字逐个对上`;
});

// ---------- 收尾 ----------

await vite.close();
console.log(`\n${failed ? '✗' : '✓'} ${passed} 项通过${failed ? `，${failed} 项失败` : ''}`);
process.exit(failed ? 1 : 0);
