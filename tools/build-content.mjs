// 由原始输入生成 chars.json / families.json / syllables.json。
// 输入（不入库，放在 .scratch/教材/）：
//   shizi.json   部编版一上 300 + 一下 400 的识字表（从教材 PDF 取出）
//   pinyin.txt   mozillazg/pinyin-data 的 pinyin.txt
//   ids.txt      cjkvi-ids 的汉字结构拆解
// 输出（入库）：src/learn/data/{chars,families,syllables}.json
// 用法：node tools/build-content.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { displaySyllable } from '../src/learn/pinyin.ts';

const RAW = process.env.RAW ?? '.scratch/教材';
const OUT = 'src/learn/data';
const need = (f) => {
  const p = join(RAW, f);
  if (!existsSync(p)) throw new Error(`缺输入 ${p}（见文件头注释）`);
  return readFileSync(p, 'utf8');
};

// ---------- 拼音 ----------

const TONE_VOWELS = {
  a: 'āáǎà', o: 'ōóǒò', e: 'ēéěè', i: 'īíǐì', u: 'ūúǔù', ü: 'ǖǘǚǜ',
};
const MARK_TO_TONE = new Map();
for (const [base, marks] of Object.entries(TONE_VOWELS)) {
  [...marks].forEach((m, i) => MARK_TO_TONE.set(m, { base, tone: i + 1 }));
}

/** 带调拼音 → { base, tone }；轻声（无调号）记 tone 0 */
function demark(py) {
  let tone = 0;
  let base = '';
  for (const ch of py.normalize('NFC')) {
    const m = MARK_TO_TONE.get(ch);
    if (m) {
      tone = m.tone;
      base += m.base;
    } else {
      base += ch;
    }
  }
  return { base, tone };
}

/** base + 声调 → 朗读串（数字调），喂 TTS 用 */
function speakOf(base, tone) {
  return tone === 0 ? base : `${base}${tone}`;
}

// 标调只有一个实现，在 src/learn/pinyin.ts（displaySyllable），这里不重复写。

// ---------- 声母 / 韵母 ----------

const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];
const AFTER_JQXY = new Set(['j', 'q', 'x', 'y']);

function split(base) {
  let sm = '';
  for (const ini of INITIALS) {
    if (base.startsWith(ini) && base.length > ini.length) {
      sm = ini;
      break;
    }
  }
  let ym = base.slice(sm.length);
  // j/q/x/y 后的 u 其实是 ü（ju → jü、yuan → yüan）
  if (AFTER_JQXY.has(sm) && ym.startsWith('u')) ym = 'ü' + ym.slice(1);
  return { sm, ym };
}

const DAN = new Set(['a', 'o', 'e', 'i', 'u', 'ü']);
const FU = new Set(['ai', 'ei', 'ui', 'ao', 'ou', 'iu', 'ie', 'üe', 'er']);
const BI = new Set(['an', 'en', 'in', 'un', 'ün', 'ang', 'eng', 'ing', 'ong']);

function poolOf(ym) {
  if (DAN.has(ym)) return 'single';
  if (FU.has(ym)) return 'compound';
  if (BI.has(ym)) return 'nasal';
  if (ym.length > 1 && 'iuü'.includes(ym[0]) && (DAN.has(ym.slice(1)) || FU.has(ym.slice(1)) || BI.has(ym.slice(1)))) {
    return 'triple';
  }
  return 'other';
}

// ---------- 读入 ----------

const shizi = JSON.parse(need('shizi.json'));
const order = [...new Set(shizi.up + shizi.down)].filter((c) => /[\u4e00-\u9fa5]/.test(c));
const volume = new Map();
for (const c of shizi.up) if (!volume.has(c)) volume.set(c, '1a');
for (const c of shizi.down) if (!volume.has(c)) volume.set(c, '1b');

const pyMap = new Map();
for (const line of need('pinyin.txt').split('\n')) {
  const m = /^U\+([0-9A-F]+):\s*([^#]+)/.exec(line);
  if (!m) continue;
  const ch = String.fromCodePoint(parseInt(m[1], 16));
  pyMap.set(ch, m[2].split(',').map((s) => s.trim()).filter(Boolean));
}

const idsMap = new Map();
for (const line of need('ids.txt').split('\n')) {
  if (line.startsWith('#') || !line.trim()) continue;
  const p = line.split('\t');
  if (p.length >= 3) idsMap.set(p[1], p[2]);
}

// 第一批 259 字当时是逐个校过的（含朗读串）。旧内容文件已经删了，
// 它的读音早就烤进了 chars.json 与 audio.json —— 这里只做「有就沿用」。
const curatedPath = join(OUT, 'content.json');
const curated = existsSync(curatedPath)
  ? new Map(JSON.parse(readFileSync(curatedPath, 'utf8')).chars.map((c) => [c.ch, c]))
  : new Map();

// ---------- 部件 ----------

const IDC = new Set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽');

/** 一级拆分（只拆一层，保留成字部件） */
function firstLevel(ch) {
  const seq = idsMap.get(ch);
  if (!seq || seq.length < 2) return [];
  if (!IDC.has(seq[0])) return [];
  return [...seq.slice(1)].filter((p) => /[\u4e00-\u9fa5]/.test(p) && p !== ch);
}

/** 递归取全部成字部件（用于判断独体/合体） */
function allParts(ch, depth = 0, acc = []) {
  const kids = firstLevel(ch);
  if (!kids.length || depth > 6) {
    if (ch !== undefined) acc.push(ch);
    return acc;
  }
  for (const k of kids) allParts(k, depth + 1, acc);
  return acc;
}

// ---------- 组 chars ----------

const chars = order.map((ch) => {
  const curatedEntry = curated.get(ch);
  const readings = pyMap.get(ch) ?? [];
  const first = readings[0] ?? '';
  const { base: fb, tone: ft } = first ? demark(first) : { base: '', tone: 0 };

  const py = curatedEntry?.py ?? first;
  // v 是 ü 的另一写法（绿 lv4）：统一成 ü，让声母/韵母拆分与标调只有一种输入
  let speak = (curatedEntry?.speak ?? (fb ? speakOf(fb, ft) : '')).replace(/v/g, 'ü');
  // 轻声必须写成 5：引擎读不出中性调，这种字只能喂汉字本身（见 pinyin.ts spokenChar）
  if (speak && !/[1-5]$/.test(speak)) speak = `${speak}5`;

  const parts = firstLevel(ch);
  const solid = parts.length === 0;

  // 异读表暂不入库：pinyin-data 里含大量古音/异体（他 tā/tuó、月 yuè/rù），
  // 直接拿来当教学内容会把音节池冲成字典噪声。多音字要人工挑（台账 §6 #6）。
  return {
    ch,
    py,
    speak,
    parts,
    ...(solid ? { solid: true } : {}),
    family: null,
    volume: volume.get(ch) ?? '1a',
  };
});

// ---------- 组 families：共享一个成字部件 ----------

// 教材《常用偏旁名称表》里的 34 个偏旁（一年级上册 p120）。
// 只用来给族标「偏旁」这个事实，不代表它一定只能当形旁。
const RADICALS = new Map(Object.entries({
  '氵': '三点水', '忄': '竖心旁', '宀': '宝盖', '辶': '走之', '女': '女字旁', '纟': '绞丝旁',
  '王': '王字旁', '木': '木字旁', '日': '日字旁', '月': '月字旁', '灬': '四点底', '目': '目字旁',
  '禾': '禾木旁', '鸟': '鸟字边', '穴': '穴宝盖', '虫': '虫字旁', '竹': '竹字头', '亻': '单人旁',
  '八': '八字头', '人': '人字头', '⺈': '斜刀头', '勹': '包字头', '亠': '京字头', '冖': '秃宝盖',
  '讠': '言字旁', '扌': '提手旁', '艹': '草字头', '口': '口字旁', '囗': '国字框', '彳': '双人旁',
  '彡': '三撇', '犭': '反犬旁', '夂': '折文', '门': '门字框',
}));

const charSet = new Set(chars.map((c) => c.ch));
const byComponent = new Map();
for (const c of chars) {
  for (const p of c.parts) {
    if (!byComponent.has(p)) byComponent.set(p, new Set());
    byComponent.get(p).add(c.ch);
  }
}

const families = [];
for (const [component, members] of byComponent) {
  if (members.size < 3) continue;
  const kind = RADICALS.has(component) ? '偏旁' : charSet.has(component) ? '成字' : '部件';
  families.push({
    id: `fam-${component}`,
    component,
    ...(RADICALS.has(component) ? { name: RADICALS.get(component) } : {}),
    kind,
    members: [...members].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
  });
}
families.sort((a, b) => b.members.length - a.members.length);

// 一个字可能落在多个族里：取成员最多的那个，其余记为 partOf
const familyOf = new Map();
for (const f of families) {
  for (const m of f.members) {
    const prev = familyOf.get(m);
    if (!prev || f.members.length > prev.members.length) familyOf.set(m, f);
  }
}
for (const c of chars) c.family = familyOf.get(c.ch)?.id ?? null;
for (const c of chars) {
  const also = families.filter((f) => f.members.includes(c.ch) && f.id !== c.family).map((f) => f.id);
  if (also.length) c.alsoIn = also;
}

// ---------- 组 syllables ----------

const syllableMap = new Map();
for (const c of chars) {
  const speak = c.speak;
  if (!speak) continue;
  const tone = Number(speak.at(-1)) || 0;
  const base = tone ? speak.slice(0, -1) : speak;
  if (!base) continue;
  if (!syllableMap.has(base)) {
    const { sm, ym } = split(base);
    syllableMap.set(base, {
      base,
      sm,
      ym,
      pool: poolOf(ym),
      tones: [1, 2, 3, 4].map((t) => speakOf(base, t)),
      display: [1, 2, 3, 4].map((t) => displaySyllable(speakOf(base, t))),
    });
  }
}
const syllables = [...syllableMap.values()].sort((a, b) => a.base.localeCompare(b.base));

// ---------- 写盘 ----------

const write = (file, data) => {
  writeFileSync(join(OUT, file), JSON.stringify(data, null, 0) + '\n');
};

write('chars.json', chars);
write('families.json', families);
write('syllables.json', syllables);

const poolCount = {};
for (const s of syllables) poolCount[s.pool] = (poolCount[s.pool] ?? 0) + 1;
const famKind = {};
for (const f of families) famKind[f.kind] = (famKind[f.kind] ?? 0) + 1;
const coveredByFam = new Set(families.flatMap((f) => f.members));
console.log('字', chars.length, '| 族', families.length, famKind, '| 音节', syllables.length, poolCount);
console.log('有族归属的字', coveredByFam.size, '| 无族', chars.length - coveredByFam.size);
console.log('多音字', chars.filter((c) => c.readings).length, '| 独体', chars.filter((c) => c.solid).length);
console.log('最大的一族', families.slice(0, 8).map((f) => `${f.component}(${f.members.length})`).join(' '));
