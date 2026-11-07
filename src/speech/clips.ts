import manifest from '@/learn/audio.json';

const clips = manifest as Record<string, string>;

/** 只认预生成音频：缺一句就是内容漏枚举（verify 会拦），运行时不出声，不换嗓子 */
function absent(text: string): void {
  if (import.meta.env.DEV) console.warn('[audio] 这句没有预生成音频，不出声：', text);
}

export type PlayOptions = { muted?: boolean };

let player: HTMLAudioElement | null = null;

function element(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
    player.volume = 1;
  }
  return player;
}

/**
 * 播放队列。
 *
 * 为什么需要队列：孩子可能在声音没说完时就作答，反馈音会和题目音抢同一个喇叭。
 * 靠 `setTimeout` 排不出正确的先后——还没出场的声音不在任何地方排队。
 *
 * 两种优先级：
 *   - 打断（playOrSpeak / playSequence）：清空队列，立刻换成这一段
 *   - 排队（queueSpeak）：接在现有声音之后，一个字都不吃
 *
 * 数学的反馈可以抢断（算式在屏幕上）；拼音与识字的题音就是题目本身，只能排队。
 */
type Item = { ids: string[]; gap: number };

const queue: Item[] = [];
let busy = false;
let generation = 0;

/**
 * 一条朗读最长也就三秒多。超过这个还没结束，就是卡住了（音频没加载完、页面被挂起）。
 *
 * 队列不排空，`whenQuiet` 就永远不会兑现——而一课里好几处都在等它：交还屏幕、翻下一屏、
 * 读完一页。没有这个兜底，一次卡顿就是把孩子锁在屏上，他只能退出。
 */
const CLIP_MAX_MS = 6000;

function playOne(id: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = element();
    let settled = false;
    let timer = 0;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    // 被打断时 pause 会触发，不放行的话队列会永久卡住
    audio.onended = done;
    audio.onerror = done;
    audio.onpause = done;
    audio.src = `${import.meta.env.BASE_URL}audio/${id}.m4a`;
    audio.currentTime = 0;
    timer = window.setTimeout(done, CLIP_MAX_MS);
    audio.play()?.catch(done);
  });
}

async function pump(): Promise<void> {
  if (busy) return;
  busy = true;
  const mine = ++generation;
  while (queue.length && mine === generation) {
    const item = queue.shift()!;
    if (item.gap) await new Promise((r) => setTimeout(r, item.gap));
    if (mine !== generation) return;
    for (const id of item.ids) {
      if (mine !== generation) return;
      await playOne(id);
    }
  }
  if (mine === generation) busy = false;
}

function enqueue(ids: string[], gap: number): void {
  const real = ids.filter(Boolean);
  if (!real.length) return;
  queue.push({ ids: real, gap });
  void pump();
}

function interrupt(ids: string[], gap: number): void {
  const real = ids.filter(Boolean);
  if (!real.length) return;
  generation += 1;
  queue.length = 0;
  busy = false;
  player?.pause();
  queue.push({ ids: real, gap });
  void pump();
}

/**
 * 读一段内容，打断当前声音。
 *
 * 全程只有一条音轨：预生成音频。构建时用同一把嗓子（晓晓）合成，
 * 读音、语速、语气都固定；没有运行时的第二个引擎，所以一节课里不会换人。
 */
export function playOrSpeak(text: string, options: PlayOptions = {}): void {
  if (options.muted) return;
  const id = clips[text];
  if (!id) return absent(text);
  interrupt([id], 0);
}

/** 同一句，但排在现有声音之后 */
export function queueSpeak(text: string, options: PlayOptions = {}): void {
  if (options.muted) return;
  const id = clips[text];
  if (!id) return absent(text);
  enqueue([id], 0);
}

/** 按顺序播几段（例如「明天还会见到」「bā」）；缺一段就跳过，不整段换嗓子 */
export function playSequence(texts: string[], options: PlayOptions = {}, gap = 0): void {
  if (options.muted || !texts.length) return;
  const playable = texts.filter((text) => clips[text]);
  if (playable.length !== texts.length) {
    for (const text of texts) if (!clips[text]) absent(text);
  }
  if (playable.length) interrupt(
    playable.map((text) => clips[text]),
    gap,
  );
}

/**
 * 队列排空的那一刻。
 *
 * 分级靠它：“他一题花了多久”要从语音念完算起——拼音题面有1–3秒长，从屏幕出现算
 * 就是把语音长度当成他的犹豫。
 */
export function whenQuiet(): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (!busy && queue.length === 0) resolve();
      else window.setTimeout(check, 80);
    };
    check();
  });
}

/** 离开页面时把队列清掉，别让上一页的声音跟到下一页 */
export function stopAudio(): void {
  generation += 1;
  queue.length = 0;
  busy = false;
  if (player) {
    player.onended = null;
    player.onpause = null;
    player.pause();
  }
}
