import manifest from '@/learn/audio.json';
import { speak, type SpeakOptions } from './tts';

const clips = manifest as Record<string, string>;

let player: HTMLAudioElement | null = null;

function element(): HTMLAudioElement {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
    player.volume = 1;
  }
  return player;
}

export function hasClip(text: string): boolean {
  return Boolean(clips[text]);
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

function playOne(id: string): Promise<void> {
  return new Promise((resolve) => {
    const audio = element();
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    // 被打断时 pause 会触发，不放行的话队列会永久卡住
    audio.onended = done;
    audio.onerror = done;
    audio.onpause = done;
    audio.src = `${import.meta.env.BASE_URL}audio/${id}.m4a`;
    audio.currentTime = 0;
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

/** 没预生成音频的临时句子直接交给引擎，不进队列（它排在队里也没人能等） */
function fallback(texts: string[], options: SpeakOptions): void {
  speak(texts.join(' '), options);
}

function idsFor(texts: string[]): string[] | null {
  const ids = texts.map((text) => clips[text]);
  return ids.every(Boolean) ? ids : null;
}

/**
 * 读一段内容，打断当前声音。
 *
 * 内容音的读音（拼音音节、汉字、固定句式）全部走预生成音频：
 * 浏览器自带的语音引擎会整体卡死、会挑到网络语音、在不同设备上音色不一，
 * 而预生成音频是构建时用同一台机器合成的，读音与语气都固定。
 * 只有没预生成的临时句子（例如带数字的自造句）才退回引擎。
 */
export function playOrSpeak(text: string, options: SpeakOptions = {}): void {
  if (options.muted) return;
  const id = clips[text];
  if (id) interrupt([id], 0);
  else fallback([text], options);
}

/** 同一句，但排在现有声音之后 */
export function queueSpeak(text: string, options: SpeakOptions = {}): void {
  if (options.muted) return;
  const id = clips[text];
  if (id) enqueue([id], 0);
  else fallback([text], options);
}

/** 按顺序播几段（例如「七 / 加 / 八」），打断当前声音 */
export function playSequence(texts: string[], options: SpeakOptions = {}, gap = 0): void {
  if (options.muted || !texts.length) return;
  const ids = idsFor(texts);
  if (ids) interrupt(ids, gap);
  else fallback(texts, options);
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
