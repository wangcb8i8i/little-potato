// 生成识字仓的关卡与配套数据。
// 输入（不入库，放 .scratch/教材/）：shizi.json 字表、ids.txt 拆字、jieba2.txt 词表
// 输出（入库）：src/learn/data/{charLevels,compose,words}.json
// 用法：node tools/build-char-levels.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const RAW = process.env.RAW ?? '.scratch/教材';
const OUT = 'src/learn/data';
const need = (f) => {
  const p = join(RAW, f);
  if (!existsSync(p)) throw new Error(`缺输入 ${p}`);
  return readFileSync(p, 'utf8');
};

const chars = JSON.parse(readFileSync(join(OUT, 'chars.json'), 'utf8'));
const families = JSON.parse(readFileSync(join(OUT, 'families.json'), 'utf8'));
const byChar = new Map(chars.map((c) => [c.ch, c]));

// ---------- 独体字：先认「不能再拆的字」 ----------

const solid = chars.filter((c) => c.solid).map((c) => c.ch);
const CHUNK = 10;
const solidLevels = [];
for (let i = 0; i < solid.length; i += CHUNK) {
  const slice = solid.slice(i, i + CHUNK);
  if (slice.length < 4) break; // 尾巴太短不单独设关，并在最后一关里
  solidLevels.push(slice);
}
if (solid.length % CHUNK && solidLevels.length) {
  solidLevels[solidLevels.length - 1].push(...solid.slice(solidLevels.length * CHUNK));
}

// ---------- 族关：按族的大小取，凑到 ~120 字 ----------

/**
 * 族关：先收《常用偏旁名称表》里点过名的偏旁族，再收「成字」族。
 * 「一」「十」这类纯结构巧合（天=一+大）不进关（台账 §6 #7）。
 * 前 200 字时一族只给两关；补到 689 后一族的字都要收，不设上限。
 */
const used = new Set(solid);
const familyLevels = [];
const ordered = [
  ...families.filter((f) => f.kind === '偏旁'),
  ...families.filter((f) => f.kind === '成字'),
];

for (const fam of ordered) {
  const fresh = fam.members.filter((m) => !used.has(m));
  // 成字的部件族只有够大才单独成关；「一」「十」这种小族并进常用字
  if (fam.kind !== '偏旁' && fresh.length < 10) continue;
  if (fresh.length < 4) continue;
  for (let i = 0; i < fresh.length; i += CHUNK) {
    const slice = fresh.slice(i, i + CHUNK);
    if (slice.length < 4) {
      // 尾巴太短：并进上一关
      const last = familyLevels[familyLevels.length - 1];
      if (last) last.chars.push(...slice);
      else familyLevels.push({ fam, chars: slice });
      continue;
    }
    familyLevels.push({ fam, chars: slice });
  }
  fresh.forEach((c) => used.add(c));
}

// 剩下的字（既不是独体、也不在任何族里）按出现顺序补关
const leftovers = chars.map((c) => c.ch).filter((ch) => !used.has(ch));
for (let i = 0; i < leftovers.length; i += CHUNK) {
  familyLevels.push({ fam: null, chars: leftovers.slice(i, i + CHUNK) });
}

// ---------- 组字表：两个部件都是字，且合起来是这一课里的字 ----------

const idsMap = new Map();
for (const line of need('ids.txt').split('\n')) {
  if (line.startsWith('#') || !line.trim()) continue;
  const p = line.split('\t');
  if (p.length >= 3) idsMap.set(p[1], p[2]);
}
const IDC = new Set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻');

// 一二三这类数字、土王士百天夫，在 IDS 里是按笔画拆的（二 = 一+一），
// 拿来当「组字」会教错：孩子会以为字是这么搭出来的。含笔画部件的整条丢掉。
const STROKE_PARTS = new Set(['一', '丨', '丿', '丶', '乙', '十', '八', '二', '三']);
const NUMERALS = new Set([...'一二三四五六七八九十百千万']);

const compose = [];
for (const c of chars) {
  const seq = idsMap.get(c.ch);
  if (!seq || seq.length !== 3 || !IDC.has(seq[0])) continue;
  const parts = [...seq.slice(1)];
  if (!parts.every((p) => byChar.has(p))) continue;
  // 全是笔画部件（一+一=二、十+一=土）才丢；口+十=叶 这种只有一个笔画部件的要留
  if (parts.every((p) => STROKE_PARTS.has(p))) continue;
  if (NUMERALS.has(c.ch)) continue;
  compose.push({ ch: c.ch, parts, kind: seq[0] === '⿰' ? 'left-right' : 'top-bottom' });
}
compose.sort((a, b) => a.ch.localeCompare(b.ch));

// ---------- 词表：两字词，两字都在表内，按词频取每字前几条 ----------

const wordPool = [];
for (const line of need('jieba2.txt').split('\n')) {
  const p = line.split(' ');
  if (p.length < 3) continue;
  const [w, f, pos] = p;
  if ([...w].length !== 2) continue;
  if (![...w].every((ch) => byChar.has(ch))) continue;
  if (pos.startsWith('nr') || ['x', 'eng', 'nz', 'ns'].includes(pos)) continue;
  wordPool.push({ w, f: Number(f) });
}
wordPool.sort((a, b) => b.f - a.f);

const wordsByChar = new Map();
for (const { w, f } of wordPool) {
  for (const ch of w) {
    const list = wordsByChar.get(ch) ?? [];
    if (list.length < 3 && !list.includes(w)) list.push(w);
    wordsByChar.set(ch, list);
  }
}
const words = [...wordsByChar.entries()].map(([ch, list]) => ({ ch, words: list }));

// ---------- 关卡：把碎关并回去 ----------

/**
 * 族关按族切，尾巴常常只有四五字；四五字的一关三分钟就完了，
 * 体验参差。这里把小于 8 字的关并进相邻的关，凑到 8–12 字为止。
 */
function mergeSmall(entries) {
  const out = [];
  for (const entry of entries) {
    if (entry.chars.length >= 8) {
      out.push(entry);
      continue;
    }
    const prev = out[out.length - 1];
    if (prev && prev.chars.length + entry.chars.length <= 12) {
      prev.chars.push(...entry.chars);
      continue;
    }
    const next = entries[entries.indexOf(entry) + 1];
    if (next && next.chars.length + entry.chars.length <= 12) {
      next.chars.unshift(...entry.chars);
      continue;
    }
    out.push(entry);
  }
  return out;
}

let mergedFamilyLevels = mergeSmall(familyLevels);

// 最后一轮：还有 6 字以下的关，无条件并进相邻关（最多 14 字）。
// 四五字的一关两分钟就完了，比「关有点长」更伤。
for (let pass = 0; pass < 6; pass++) {
  const idx = mergedFamilyLevels.findIndex((e) => e.chars.length < 6);
  if (idx < 0) break;
  const entry = mergedFamilyLevels[idx];
  const target = idx > 0 ? mergedFamilyLevels[idx - 1] : mergedFamilyLevels[idx + 1];
  if (!target) break;
  if (target === mergedFamilyLevels[idx - 1]) target.chars.push(...entry.chars);
  else target.chars.unshift(...entry.chars);
  mergedFamilyLevels.splice(idx, 1);
}

// ---------- 关卡 ----------

const levels = [];
solidLevels.forEach((charsOfLevel, i) => {
  levels.push({
    id: `ch-solid-${i + 1}`,
    bank: 'char',
    title: i === 0 ? '独体字·一' : `独体字·${['一', '二', '三', '四', '五', '六', '七', '八'][i] ?? i + 1}`,
    goal: '这些字不能再拆了，别的字都是用它们搭起来的',
    chars: charsOfLevel,
    practice: Math.min(12, charsOfLevel.length),
  });
});
mergedFamilyLevels.forEach(({ fam, chars: charsOfLevel }, i) => {
  if (!fam) {
    levels.push({
      id: `ch-more-${i + 1}`,
      bank: 'char',
      title: `常用字·${i + 1}`,
      goal: '剩下这些常用字，一个一个认',
      chars: charsOfLevel,
      practice: Math.min(12, charsOfLevel.length),
    });
    return;
  }
  levels.push({
    id: `ch-${fam.component}-${i + 1}`,
    bank: 'char',
    title: fam.name ? `${fam.name}` : `${fam.component} 字旁`,
    goal: fam.name ? `带「${fam.name}」的字，多半跟它的意思有关` : `认一批含「${fam.component}」的字`,
    chars: charsOfLevel,
    radical: fam.component,
    radicalName: fam.name ?? null,
    practice: Math.min(12, charsOfLevel.length),
  });
});

// ---------- 写盘 ----------

const write = (file, data) => writeFileSync(join(OUT, file), JSON.stringify(data, null, 0) + '\n');
write('charLevels.json', levels);
write('compose.json', compose);
write('words.json', words);

const totalChars = new Set(levels.flatMap((l) => l.chars)).size;
console.log('关', levels.length, '（独体', solidLevels.length, '+ 族关', mergedFamilyLevels.length, '）');
console.log('覆盖字', totalChars);
console.log('组字表', compose.length, '条，例：', compose.slice(0, 6).map((c) => `${c.parts.join('+')}=${c.ch}`).join(' '));
console.log('词表', words.length, '字有词，共', words.reduce((s, x) => s + x.words.length, 0), '个词');
console.log('每关字数', levels.map((l) => l.chars.length).join(','));
