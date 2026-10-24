// 预生成朗读音频：内容里的每个读音 + 固定短语 → public/audio/*.m4a + src/learn/audio.json
// 只在 macOS 上可用（依赖 say / afconvert）。新增内容后重跑即可，已存在的文件会跳过。
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';

const ROOT = new URL('../', import.meta.url);
const VOICE = process.env.SAY_VOICE ?? 'Tingting';
const OUT_DIR = new URL('public/audio/', ROOT);
const MANIFEST = new URL('src/learn/audio.json', ROOT);
fs.mkdirSync(OUT_DIR, { recursive: true });

const content = JSON.parse(fs.readFileSync(new URL('src/learn/data/content.json', ROOT), 'utf8'));

const texts = new Set();

// 拼音音节
for (const station of content.stations) for (const syl of station.syllables) texts.add(syl.speak);
// 识字读音
for (const ch of content.chars) texts.add(ch.speak);

// 固定短语（界面语音）
for (const phrase of [
  '口算', '拼音', '识字',
  '对了', '真棒', '答对了', '好厉害',
  '听一听，是哪一个字', '看这个字，选一张图', '听一听，是哪一组字母',
  '听一听，是哪一个', '听一听，是第几声', '先看一遍，跟着读',
  '小豆在这儿，我们开始吧',
  '今天已经做过啦，还想再来一次吗',
  '我叫小豆，我们一起做三件事',
  '今天也一起做三件事吧',
  '今天做过啦，明天再来',
  '我们已经连着来了好几天，今天再来一次吧',
]) texts.add(phrase);

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const cn = (v) => {
  if (v < 10) return DIGITS[v];
  const t = Math.floor(v / 10);
  const o = v % 10;
  const head = t === 1 ? '十' : `${DIGITS[t]}十`;
  return o ? `${head}${DIGITS[o]}` : head;
};
for (let n = 1; n <= 71; n++) texts.add(`第${cn(n)}次`);

// 情境题的整句（内容里固定的那几十句）
for (const node of content.arithmetic.nodes) {
  for (const problem of node.problems) {
    if (problem.text) texts.add(problem.text.replace(/\s*\d+\s*/g, (d) => cn(Number(d.trim()))));
  }
}

// 数字与运算词：口算的「听题」按序列播（7 加 8），避免把算式整句交给引擎
for (let value = 0; value <= 20; value++) texts.add(cn(value));
texts.add('加');
texts.add('减');



const key = (text) => crypto.createHash('sha1').update(text).digest('hex').slice(0, 12);

let created = 0;
let skipped = 0;
const manifest = {};

for (const text of texts) {
  const id = key(text);
  manifest[text] = id;
  const aiff = `/tmp/say-${id}.aiff`;
  const out = new URL(`${id}.m4a`, OUT_DIR);
  if (fs.existsSync(out)) {
    skipped++;
    continue;
  }
  try {
    execFileSync('say', ['-v', VOICE, '-o', aiff, text], { stdio: 'pipe' });
    execFileSync('afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '64000', aiff, out.pathname], {
      stdio: 'pipe',
    });
    fs.unlinkSync(aiff);
    created++;
  } catch (error) {
    console.error(`失败: ${text} — ${error.message}`);
  }
}

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 0) + '\n');
const total = fs.readdirSync(OUT_DIR).length;
const bytes = fs.readdirSync(OUT_DIR).reduce((sum, f) => sum + fs.statSync(new URL(f, OUT_DIR)).size, 0);
console.log(`音频 ${texts.size} 条：新建 ${created}，跳过 ${skipped}，目录共 ${total} 个文件，${(bytes / 1024 / 1024).toFixed(2)} MB`);
