// 预生成朗读音频：内容里的每个读音 + 固定短语 → public/audio/*.m4a + src/learn/audio.json
//
// 引擎是 Edge 的在线神经语音（与 Azure 同源，无需 key），所以这一步要联网；
// 产物是静态文件，运行时不再联网。依赖 ffmpeg 去首尾静音并统一编码。
//
// 重跑会跳过已存在的文件；想整批重做先删 public/audio。
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { EdgeTTS } from '@andresaya/edge-tts';
import { spokenChar, spokenSyllable } from '../src/learn/pinyin.ts';
import { cnNumber, localizeNumbers, mathSpeech } from '../src/speech/numbers.ts';

const ROOT = new URL('../', import.meta.url);
const VOICE = process.env.VOICE ?? 'zh-CN-XiaoxiaoNeural';
const RATE = process.env.RATE ?? '+0%';
const OUT_DIR = new URL('public/audio/', ROOT);
const MANIFEST = new URL('src/learn/audio.json', ROOT);
const CONCURRENCY = 6;

// 每段录音自带约 0.2 秒前静音和 0.6 秒后静音，接起来像几个人各念一句；
// 掐到 50ms 前、150ms 后，分段播放才连得上。
const TRIM = [
  'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05',
  'areverse',
  'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05',
  'areverse',
  'apad=pad_dur=0.15',
].join(',');

try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'pipe' });
} catch {
  console.error('缺少 ffmpeg：brew install ffmpeg');
  process.exit(1);
}

const content = JSON.parse(fs.readFileSync(new URL('src/learn/data/content.json', ROOT), 'utf8'));

/** 查找串 → 朗读串。查找串是代码里写的那个（拼音读 speak、汉字读 speak、口算读整句） */
const texts = new Map();
const add = (key, said = key) => {
  if (!texts.has(key)) texts.set(key, said);
};

// 拼音音节：读带调拼音，不读汉字（汉字有多音字风险）
for (const station of content.stations) {
  for (const syl of station.syllables) add(syl.speak, spokenSyllable(syl.speak));
}

// 学习库的识字读音：689 字的朗读串（轻声读汉字本身，见 pinyin.ts spokenChar）
const libraryChars = JSON.parse(fs.readFileSync(new URL('src/learn/data/chars.json', ROOT), 'utf8'));
for (const ch of libraryChars) add(ch.speak, spokenChar(ch.ch, ch.speak));

// 偏旁的名称：归族题会念一遍（三点水 / 木字旁……）
const libraryFamilies = JSON.parse(fs.readFileSync(new URL('src/learn/data/families.json', ROOT), 'utf8'));
for (const fam of libraryFamilies) if (fam.name) add(fam.name);

// 学习库的音节：教材 689 字用到的全部音节 × 四个声调。
// 拼读关与标调关都要随机挑调，所以四个调都得有，不能只备一声。
const library = JSON.parse(fs.readFileSync(new URL('src/learn/data/syllables.json', ROOT), 'utf8'));
for (const syl of library) {
  for (const tone of syl.tones) add(tone, spokenSyllable(tone));
}

// 识字读音：1–4 声读拼音，轻声只能读汉字
for (const ch of content.chars) add(ch.speak, spokenChar(ch.ch, ch.speak));

// 固定短语（界面语音）
for (const phrase of [
  '口算', '拼音', '识字',
  '对了', '真棒', '答对了', '好厉害',
  '听一听，是哪一个字', '看这个字，选一张图', '听一听，是哪一组字母',
  '听一听，是哪一个', '听一听，是第几声', '先看一遍，跟着读',
  '听一听，把它拼出来', '再试一次', '这次先到这里，明天接着来',
  '接着上次，从中间继续',
  '今天全对啦', '今天大部分都对了', '有几道下次再练练',
  '明天还在这儿等你', '小豆陪你一起走', '今天的草地开满了花',
  '小豆在这儿，我们开始吧',
  '今天已经做过啦，还想再来一次吗',
  '我叫小豆，我们一起做三件事',
  '今天也一起做三件事吧',
  '明天还会见到这几块', '明天还会见到新的音节',
  '听一听，把两块推到中间', '听一听，标在哪、是第几声',
  '今天做过啦，明天再来',
  '我们已经连着来了好几天，今天再来一次吧',
]) add(phrase);

// 第 N 次
for (let n = 1; n <= 71; n++) add(`第${cnNumber(n)}次`);

// 站牌报题量：「口算，五题」——题量跟设置走，不是固定串。
// 上限 30 与 quiz-audit 的题量断言对得上：真出现 30 题以上的站，审计会报出来。
for (const label of ['口算', '拼音', '识字']) {
  for (let n = 1; n <= 30; n++) add(`${label}，${cnNumber(n)}题`);
}

// 首页小豆的台词按剩余站数变
for (let n = 1; n <= 3; n++) add(`还剩${cnNumber(n)}件事，我们接着来`);
add('上次做到一半，我们从中间接着来');
add('今天走完了，明天再来');

// 学习库的算术池：口算整句 + 情境题干（题干存阿拉伯数字，朗读时转中文）
const mathPool = JSON.parse(fs.readFileSync(new URL('src/learn/data/mathPool.json', ROOT), 'utf8'));
for (const p of mathPool.problems) {
  add(mathSpeech(p.a, p.op, p.b));
  if (p.text) add(localizeNumbers(p.text));
}
for (const p of mathPool.place) add(cnNumber(p.value));

// 口算与情境题：整句一条，不走分段拼接
for (const node of content.arithmetic.nodes) {
  for (const problem of node.problems) {
    add(mathSpeech(problem.a, problem.op, problem.b));
    if (problem.text) add(problem.text, localizeNumbers(problem.text));
  }
}

// 哈希带上引擎参数：换音色或语速就会整批重生成，而不是悄悄留下旧声音
const key = (said) => crypto.createHash('sha1').update(`${VOICE}|${RATE}|${said}`).digest('hex').slice(0, 12);

// 一个 worker 复用一个连接就够：每条新建实例要多付一次握手（实测 6.2s vs 2.1s）
async function synth(tts, said, out) {
  const mp3 = `/tmp/edge-${crypto.randomBytes(6).toString('hex')}.mp3`;
  try {
    const result = await tts.generate(said, VOICE, { rate: RATE });
    fs.writeFileSync(mp3, result.audio);
    execFileSync('ffmpeg', ['-y', '-v', 'quiet', '-i', mp3, '-af', TRIM, '-c:a', 'aac', '-b:a', '32k', '-ar', '24000', '-ac', '1', out], {
      stdio: 'pipe',
    });
  } finally {
    fs.rmSync(mp3, { force: true });
  }
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const jobs = [];
const queued = new Set();
const manifest = {};
const failures = [];
let created = 0;
let skipped = 0;

for (const [text, said] of texts) {
  const id = key(said);
  manifest[text] = id;
  const out = new URL(`${id}.m4a`, OUT_DIR);
  // 同音共用一条音频（的/得）：只合成一次，否则两个写入抢同一个文件
  if (fs.existsSync(out) || queued.has(id)) {
    skipped++;
    continue;
  }
  queued.add(id);
  jobs.push(async (tts) => {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await synth(tts, said, out.pathname);
        created++;
        return;
      } catch (error) {
        if (attempt === 3) failures.push(`${text}（读作 ${said}）— ${error.message}`);
        else await new Promise((r) => setTimeout(r, 800 * attempt));
      }
    }
  });
}

async function run() {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      const tts = new EdgeTTS();
      while (queue.length) await queue.shift()(tts);
    }),
  );
}
await run();

// 清掉不再被引用的音频，别让旧引擎的产物留在目录里
const alive = new Set(Object.values(manifest).map((value) => `${value}.m4a`));
let removed = 0;
for (const file of fs.readdirSync(OUT_DIR)) {
  if (!alive.has(file)) {
    fs.rmSync(new URL(file, OUT_DIR));
    removed++;
  }
}

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 0) + '\n');
const bytes = fs.readdirSync(OUT_DIR).reduce((sum, f) => sum + fs.statSync(new URL(f, OUT_DIR)).size, 0);
console.log(
  `音频 ${texts.size} 条：新建 ${created}，跳过 ${skipped}，清理 ${removed}，目录共 ${alive.size} 个文件，${(bytes / 1024 / 1024).toFixed(2)} MB`,
);
if (failures.length) {
  console.error(`失败 ${failures.length} 条：\n${failures.join('\n')}`);
  process.exit(1);
}
