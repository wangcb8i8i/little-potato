// 预生成朗读音频：内容里的每个读音 + 固定短语 → public/audio/*.m4a + src/learn/audio.json
//
// 引擎是 Edge 的在线神经语音（与 Azure 同源，无需 key），所以这一步要联网；
// 产物是静态文件，运行时不再联网。依赖 ffmpeg 去首尾静音并统一编码。
//
// 重跑会跳过已存在的文件；想整批重做先删 public/audio。
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { EdgeTTS } from '@andresaya/edge-tts';
import { collectLines } from './audio-lines.mjs';
import { clipKey } from './audio-key.mjs';

const ROOT = new URL('../', import.meta.url);
const VOICE = process.env.VOICE ?? 'zh-CN-XiaoxiaoNeural';
// 孩子听的是指令，不是讲稿：成人语速（−10%）念题干约 4.7 字/秒，6–8 岁跟不上
const RATE = process.env.RATE ?? '-20%';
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

/** 要念哪些台词：与自检共用 audio-lines 那一份枚举，两边不会对不上 */
const texts = collectLines(ROOT);

/** 台词自带嗓音就用它，没带才落到这一批的默认音色 */
const VOICE_OF = (line) => line.voice ?? VOICE;
const RATE_OF = (line) => line.rate ?? RATE;

/**
 * 载句只要最后那个音节：载句与目标之间的静音就是切点（倒数第二段静音之后）。
 * 只有一段静音说明载句没读出停顿，宁可报错也不把整句剪进合成音里。
 */
function tailStart(mp3) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-i', mp3, '-af', 'silencedetect=noise=-45dB:d=0.15', '-f', 'null', '-'], {
    encoding: 'utf8',
  });
  const gaps = [];
  let open = null;
  for (const match of stderr.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (match[1] === 'start') open = Number(match[2]);
    else if (open !== null) {
      gaps.push({ start: open, end: Number(match[2]) });
      open = null;
    }
  }
  const cut = gaps.length >= 2 ? gaps[gaps.length - 2].end : undefined;
  if (cut === undefined) throw new Error(`载句里找不到分隔静音（只找到 ${gaps.length} 段）：${mp3}`);
  return cut;
}

// 一个 worker 复用一个连接就够：每条新建实例要多付一次握手（实测 6.2s vs 2.1s）
async function synth(tts, line, out) {
  const mp3 = `/tmp/edge-${crypto.randomBytes(6).toString('hex')}.mp3`;
  try {
    const result = await tts.generate(line.said, VOICE_OF(line), { rate: RATE_OF(line) });
    fs.writeFileSync(mp3, result.audio);
    const seek = line.keep === 'tail' ? ['-ss', String(tailStart(mp3))] : [];
    execFileSync('ffmpeg', ['-y', '-v', 'quiet', ...seek, '-i', mp3, '-af', TRIM, '-c:a', 'aac', '-b:a', '32k', '-ar', '24000', '-ac', '1', out], {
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

for (const [text, value] of texts) {
  const line = typeof value === 'string' ? { said: value } : value;
  const id = clipKey(line, { voice: VOICE, rate: RATE });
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
        await synth(tts, line, out.pathname);
        created++;
        return;
      } catch (error) {
        if (attempt === 3) failures.push(`${text}（读作 ${line.said}）— ${error.message}`);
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
