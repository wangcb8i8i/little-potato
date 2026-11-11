/**
 * 场地音效。
 *
 * 走独立声道，不进 `clips.ts` 的队列：那条队列是串行的，音效排进去就会落到还没说完的
 * 题目语音之后，落手那一刻等于没声。所以这里另开一个 AudioContext，两边互不影响。
 *
 * 四个音都 ≤150ms 且无延音尾——再长就会盖住紧跟着的人声。
 */

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

/** iOS 只允许在手势里创建或唤醒音频上下文；放在 mount 时创建会静默失败 */
function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return out ? { ctx, out } : null;
}

/** 马林巴的构成：基音 + 一个弱二次谐波，8ms 起音后指数衰减 */
function tone(c: AudioContext, dest: GainNode, freq: number, at: number, dur: number, gain: number): void {
  const body = c.createOscillator();
  body.type = 'sine';
  body.frequency.value = freq;
  const bell = c.createOscillator();
  bell.type = 'sine';
  bell.frequency.value = freq * 2;
  const bellGain = c.createGain();
  bellGain.gain.value = 0.22;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  body.connect(g);
  bell.connect(bellGain).connect(g);
  g.connect(dest);
  body.start(at);
  bell.start(at);
  body.stop(at + dur + 0.02);
  bell.stop(at + dur + 0.02);
}

/** 落手：噪声过带通，30ms 衰完。是「嗒」，不是「叮」 */
export function tap(): void {
  const a = audio();
  if (!a || muted) return;
  const { ctx: c, out: dest } = a;
  if (!noise) {
    noise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.06), c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1300;
  band.Q.value = 1.1;
  const g = c.createGain();
  const t = c.currentTime;
  g.gain.setValueAtTime(0.5, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  src.connect(band).connect(g).connect(dest);
  src.start(t);
  src.stop(t + 0.05);
}

/** 对：两个音往上走 */
export function right(): void {
  const a = audio();
  if (!a || muted) return;
  const t = a.ctx.currentTime;
  tone(a.ctx, a.out, 523.25, t, 0.13, 0.22);
  tone(a.ctx, a.out, 783.99, t + 0.055, 0.16, 0.18);
}

/**
 * 落册：一个词被印到本子上。
 *
 * 比「对」厚一档——低频一点点、加一层纸面的沙沙，落下去有重量。
 * 收在 200ms 内：紧接着要念这个词，音效不能压住人声。
 */
export function stamp(): void {
  const a = audio();
  if (!a || muted) return;
  const { ctx: c, out: dest } = a;
  const t = c.currentTime;

  // 木头/桌面的那一下
  tone(c, dest, 196, t, 0.09, 0.16);
  tone(c, dest, 294, t + 0.01, 0.07, 0.1);

  // 纸面的沙沙：一小段噪声，收得很快
  if (!noise) {
    noise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.06), c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2600;
  band.Q.value = 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(0.28, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  src.connect(band).connect(g).connect(dest);
  src.start(t);
  src.stop(t + 0.14);
}

/**
 * 撞：两张牌合到一起。木质短促，是"我把它合上了"的那一下。
 * 必须 ≤120ms——紧接着是"吞下去"，两个声音要靠先后分开，不能叠成一团。
 */
export function clack(): void {
  const a = audio();
  if (!a || muted) return;
  tone(a.ctx, a.out, 196, a.ctx.currentTime, 0.09, 0.18);
  tone(a.ctx, a.out, 294, a.ctx.currentTime + 0.01, 0.06, 0.1);
  if (!noise) {
    noise = a.ctx.createBuffer(1, Math.ceil(a.ctx.sampleRate * 0.06), a.ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = a.ctx.createBufferSource();
  src.buffer = noise;
  const band = a.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 2400;
  band.Q.value = 0.8;
  const g = a.ctx.createGain();
  const t = a.ctx.currentTime;
  g.gain.setValueAtTime(0.22, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  src.connect(band).connect(g).connect(a.out);
  src.start(t);
  src.stop(t + 0.11);
}

/**
 * 咕咚：豆子把词吞下去的那一口。
 *
 * 一个从 520Hz 滑到 150Hz 的短音——像东西掉进一个软的东西里。
 * 不是"得分声"：它得听起来像一件发生在它身上的事。
 */
export function gulp(): void {
  const a = audio();
  if (!a || muted) return;
  const c = a.ctx;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.16);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  o.connect(g).connect(a.out);
  o.start(t);
  o.stop(t + 0.26);
}

/**
 * 落定：属和弦接主和弦。
 *
 * 不用在每一题上——每一题都解决，解决感就没了。留给「第 3 个词」这种节点：
 * 一个乐句结束，不是又响了一下。
 */
export function resolve(): void {
  const a = audio();
  if (!a || muted) return;
  const { ctx: c, out: dest } = a;
  const t = c.currentTime;
  [392, 493.88, 587.33].forEach((f) => tone(c, dest, f, t, 0.16, 0.07));
  [523.25, 659.25, 783.99].forEach((f) => tone(c, dest, f, t + 0.14, 0.42, 0.085));
}

/** 翻页：一片纸从右往左掠过去，比落册长一档 */
export function page(): void {
  const a = audio();
  if (!a || muted) return;
  const { ctx: c, out: dest } = a;
  const t = c.currentTime;
  if (!noise) {
    noise = c.createBuffer(1, Math.ceil(c.sampleRate * 0.06), c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noise;
  src.loop = true;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 0.7;
  band.frequency.setValueAtTime(900, t);
  band.frequency.exponentialRampToValueAtTime(3200, t + 0.22);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.3, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  src.connect(band).connect(g).connect(dest);
  src.start(t);
  src.stop(t + 0.32);
}

/** 花开：三个音轻轻铺开，接在「对」后面，比它更软更长 */
export function bloom(): void {
  const a = audio();
  if (!a || muted) return;
  const t = a.ctx.currentTime;
  [523.25, 659.25, 783.99].forEach((freq, i) => tone(a.ctx, a.out, freq, t + i * 0.05, 0.26, 0.11));
}

/**
 * 落位：一块牌子坐进槽里。
 *
 * 只说明「它进去了」，不说「它对了」——对错在这里必须同一声音，
 * 否则答对前的那一下就把判定漏给他了。
 */
export function seat(): void {
  const a = audio();
  if (!a || muted) return;
  const t = a.ctx.currentTime;
  tone(a.ctx, a.out, 262, t, 0.06, 0.1);
  tone(a.ctx, a.out, 196, t + 0.012, 0.08, 0.08);
}

/**
 * 听见了：他开口念完，豆子应一声。
 *
 * 比「对」轻得多——它只说「我在听」，不是「你念对了」。没有语音识别，
 * 这是唯一能给的回应；再重一点就成了他在等她判对错。
 */
export function heard(): void {
  const a = audio();
  if (!a || muted) return;
  tone(a.ctx, a.out, 587.33, a.ctx.currentTime, 0.14, 0.09);
}

/**
 * 错：一个音柔柔往下滑。
 *
 * 不能是报警声——它得跟人声那句「再试一次」一个语气。禁止方波、禁止低频重击。
 */
export function wrong(): void {
  const a = audio();
  if (!a || muted) return;
  const c = a.ctx;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(392, t);
  o.frequency.exponentialRampToValueAtTime(311.13, t + 0.14);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.14, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.connect(g).connect(a.out);
  o.start(t);
  o.stop(t + 0.22);
}
