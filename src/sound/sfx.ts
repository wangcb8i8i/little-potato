export type SoundName = 'correct' | 'retry' | 'task' | 'filled';

export type SoundOptions = {
  muted: boolean;
  reducedSound: boolean;
};

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!context) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

function tone(
  ctx: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  volume: number
): void {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, ctx.currentTime + startAt);
  gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    ctx.currentTime + startAt + duration
  );
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(ctx.currentTime + startAt);
  oscillator.stop(ctx.currentTime + startAt + duration + 0.02);
}

const SEQUENCES: Record<SoundName, { freq: number; at: number; dur: number }[]> =
  {
    correct: [{ freq: 659.25, at: 0, dur: 0.12 }],
    retry: [
      { freq: 440, at: 0, dur: 0.12 },
      { freq: 392, at: 0.1, dur: 0.14 },
    ],
    task: [
      { freq: 523.25, at: 0, dur: 0.12 },
      { freq: 659.25, at: 0.1, dur: 0.12 },
      { freq: 783.99, at: 0.2, dur: 0.16 },
    ],
    filled: [
      { freq: 523.25, at: 0, dur: 0.12 },
      { freq: 659.25, at: 0.1, dur: 0.12 },
      { freq: 783.99, at: 0.2, dur: 0.12 },
      { freq: 1046.5, at: 0.3, dur: 0.26 },
    ],
  };

/** muted 全静；reducedSound 只保留"做对/再看看"两个提示音 */
export function playSfx(name: SoundName, options: SoundOptions): void {
  if (options.muted) return;
  if (options.reducedSound && (name === 'task' || name === 'filled')) return;
  const ctx = audio();
  if (!ctx) return;
  for (const note of SEQUENCES[name]) {
    tone(ctx, note.freq, note.at, note.dur, 0.05);
  }
}
