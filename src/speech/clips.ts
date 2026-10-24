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
 * 读一段内容。
 *
 * 内容音的读音（拼音音节、汉字、固定句式）全部走预生成音频：
 * 浏览器自带的语音引擎会整体卡死、会挑到网络语音、在不同设备上音色不一，
 * 而预生成音频是构建时用同一台机器合成的，读音与语气都固定。
 * 只有没预生成的临时句子（例如带数字的自造句）才退回引擎。
 */
export function playOrSpeak(text: string, options: SpeakOptions = {}): void {
  if (options.muted) return;
  const id = clips[text];
  if (!id) {
    speak(text, options);
    return;
  }
  const audio = element();
  audio.src = `${import.meta.env.BASE_URL}audio/${id}.m4a`;
  audio.currentTime = 0;
  const started = audio.play();
  if (started) started.catch(() => speak(text, options));
}

/**
 * 按顺序播几段（例如「七 / 加 / 八」）：每一段都是预生成音频，
 * 任何一段缺失就整句退回引擎，避免半句有声音半句没有。
 */
export function playSequence(texts: string[], options: SpeakOptions = {}): void {
  if (options.muted) return;
  if (!texts.length) return;
  if (texts.some((text) => !clips[text])) {
    speak(texts.join(' '), options);
    return;
  }
  const audio = element();
  let index = 0;
  const next = () => {
    if (index >= texts.length) return;
    const id = clips[texts[index++]];
    audio.src = `${import.meta.env.BASE_URL}audio/${id}.m4a`;
    audio.currentTime = 0;
    void audio.play().catch(() => {});
  };
  audio.onended = next;
  next();
}
