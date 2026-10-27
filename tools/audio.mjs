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
import { collectLines } from './audio-lines.mjs';

const ROOT = new URL('../', import.meta.url);
const VOICE = process.env.VOICE ?? 'zh-CN-XiaoxiaoNeural';
const RATE = process.env.RATE ?? '-10%';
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
