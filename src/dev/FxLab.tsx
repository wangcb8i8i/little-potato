/**
 * 反馈对照台：`?fx` 打开。四个「拼对之后」的变体并排自循环，只为做决定用。
 *
 * 声音全部程序化（无新素材）；每个变体的动画都收在 950ms 里——与现有箭头等待同步，
 * 任何一条都不会让一趟课变长。
 */
import { useEffect, useState } from 'react';
import { Bean } from '@/components/Bean';
import './fx.css';

const LOOP_MS = 2800;

/* ---------- 声音：全部程序化，零素材 ---------- */

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine'): void {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  const t = c.currentTime + at;
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noiseBurst(at: number, dur: number, gain: number, freq: number, q = 0.9): void {
  const c = audio();
  if (!c) return;
  const len = Math.ceil(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = freq;
  band.Q.value = q;
  const g = c.createGain();
  const t = c.currentTime + at;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(band).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** 咕咚：从高到低的一口 */
function gulp(): void {
  const c = audio();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  const t = c.currentTime;
  o.type = 'sine';
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(150, t + 0.16);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.22, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.26);
}

/** 木头的“嗒” */
function clack(): void {
  tone(196, 0, 0.09, 0.18);
  tone(294, 0.01, 0.06, 0.1);
  noiseBurst(0, 0.09, 0.22, 2400, 0.8);
}

/** 现有做法：三个音往上走 + 一层软和弦 */
function chime(): void {
  [523.25, 783.99].forEach((f, i) => tone(f, i * 0.055, 0.16, 0.15));
  [523.25, 659.25, 783.99].forEach((f, i) => tone(f, 0.02 + i * 0.05, 0.26, 0.07));
}

/** 音乐解决：属和弦 → 主和弦 */
function resolve(): void {
  [392, 493.88, 587.33].forEach((f) => tone(f, 0, 0.18, 0.1));
  [523.25, 659.25, 783.99].forEach((f) => tone(f, 0.16, 0.5, 0.12));
}

/* ---------- 舞台 ---------- */

/**
 * 自动循环 + 点一下重播。
 * 点这一下不只是重播——浏览器的音频上下文必须由手势唤醒，否则整台机器是哑的。
 */
function useLoop(): [number, () => void] {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), LOOP_MS);
    return () => window.clearInterval(id);
  }, []);
  return [tick, () => setTick((t) => t + 1)];
}

function Frame({
  title,
  note,
  onReplay,
  children,
}: {
  title: string;
  note: string;
  onReplay: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="fx" onClick={onReplay}>
      <h2 className="fx__title">{title}</h2>
      <p className="fx__note">{note}</p>
      <div className="fx__stage">{children}</div>
      <span className="fx__replay">点一下重播</span>
    </section>
  );
}

/** 现状：花 + 叮 */
function V0() {
  const [tick, replay] = useLoop();
  useEffect(() => {
    chime();
  }, [tick]);
  return (
    <Frame title="现在的做法" note="三个音往上走 + 一朵花" onReplay={replay}>
      <div className="fx__row" key={tick}>
        <span className="fx__slot is-on">人</span>
        <span className="fx__slot is-on">口</span>
      </div>
      <Bean size={88} mood="happy" />
      <div className="fx__flowers">
        {[0, 1, 2, 3, 4].map((i) => (
          <span className="fx__flower" style={{ animationDelay: `${i * 60}ms` }} key={i} />
        ))}
      </div>
    </Frame>
  );
}

/** 豆子接住：词飞进嘴里，它吞下去，身上多一行字 */
function V1() {
  const [tick, replay] = useLoop();
  const [words, setWords] = useState<string[]>([]);
  useEffect(() => {
    gulp();
    const id = window.setTimeout(() => setWords((w) => (w.length >= 3 ? ['人口'] : [...w, '人口'])), 420);
    return () => window.clearTimeout(id);
  }, [tick]);
  return (
    <Frame title="豆子接住" note="词飞进它嘴里 → 它吞下去 → 身上多一行它会的词" onReplay={replay}>
      <div className="fx__row" key={`r${tick}`}>
        <span className="fx__slot is-on">人</span>
        <span className="fx__slot is-on">口</span>
      </div>
      <div className="fx__word-fly" key={`f${tick}`}>
        人口
      </div>
      <Bean size={88} mood="happy" className={`fx__bean fx__bean--${tick % 2}`} key={`b${tick}`} />
      <div className="fx__learned">
        {words.map((w, i) => (
          <span key={i} className="fx__learned-word">
            {w}
          </span>
        ))}
      </div>
    </Frame>
  );
}

/** 物理合体：两张牌合成一张，落定有回弹 */
function V2() {
  const [tick, replay] = useLoop();
  useEffect(() => {
    clack();
  }, [tick]);
  return (
    <Frame title="物理合体" note="两张牌撞成一张，带惯性落定（木质“嗒”）" onReplay={replay}>
      <div className="fx__row" key={`r${tick}`}>
        <span className="fx__slot fx__slot--left is-on">人</span>
        <span className="fx__slot fx__slot--right is-on">口</span>
      </div>
      <div className="fx__merged" key={`m${tick}`}>
        人口
      </div>
      <Bean size={88} mood="happy" />
    </Frame>
  );
}

/** 音乐解决：属和弦 → 主和弦 */
function V3() {
  const [tick, replay] = useLoop();
  useEffect(() => {
    resolve();
  }, [tick]);
  return (
    <Frame title="音乐解决" note="每一次答对就是一个乐句的落点，不上不下变成尘埃落定" onReplay={replay}>
      <div className="fx__row" key={`r${tick}`}>
        <span className="fx__slot is-on">人</span>
        <span className="fx__slot is-on">口</span>
      </div>
      <div className="fx__merged fx__merged--lift" key={`m${tick}`}>
        人口
      </div>
      <Bean size={88} mood="happy" />
    </Frame>
  );
}

/** 我推荐：接住 + 合体 */
function V4() {
  const [tick, replay] = useLoop();
  const [words, setWords] = useState<string[]>([]);
  useEffect(() => {
    clack();
    gulp();
    const id = window.setTimeout(() => setWords((w) => (w.length >= 3 ? ['人口'] : [...w, '人口'])), 420);
    return () => window.clearTimeout(id);
  }, [tick]);
  return (
    <Frame title="接住 + 合体（我推荐）" note="牌先撞成一张 → 飞进豆子嘴里 → 它身上多一行" onReplay={replay}>
      <div className="fx__row" key={`r${tick}`}>
        <span className="fx__slot fx__slot--left is-on">人</span>
        <span className="fx__slot fx__slot--right is-on">口</span>
      </div>
      <div className="fx__merged fx__merged--fly" key={`m${tick}`}>
        人口
      </div>
      <Bean size={88} mood="happy" key={`b${tick}`} />
      <div className="fx__learned">
        {words.map((w, i) => (
          <span key={i} className="fx__learned-word">
            {w}
          </span>
        ))}
      </div>
    </Frame>
  );
}

export function FxLab() {
  return (
    <div className="fxlab">
      <p className="fxlab__hint">
        五个变体每 2.8 秒循环一次，<b>点任意一栏可以立刻重播</b>（第一下点击才会出声）。
        每个动画都收在 950ms 内，不会让一趟课变长。
      </p>
      <div className="fxlab__grid">
        <V0 />
        <V1 />
        <V2 />
        <V3 />
        <V4 />
      </div>
    </div>
  );
}
