import { displaySyllable } from '@/learn/content';
import { SpeakerGlyph } from './Glyph';

/**
 * 题面的听筒：音频题的锚点，也是重听按钮。
 * 它承担「这一题靠听」这个信息，所以不做成小图标——孩子错过一次朗读就得靠它重来。
 */
export function Dial({ onTap, size = 104 }: { onTap: () => void; size?: number }) {
  return (
    <button
      type="button"
      className="dial"
      style={{ width: size, height: size }}
      onClick={onTap}
      aria-label="再听一遍"
    >
      <SpeakerGlyph size={Math.round(size * 0.4)} />
    </button>
  );
}

/** 四个声调的走向：一声平、二声升、三声拐、四声降 */
const TONE_CURVE: Record<number, string> = {
  1: 'M6 10C32 9 68 9 94 10',
  2: 'M6 30C34 28 60 20 94 8',
  3: 'M6 14C26 34 52 36 94 8',
  4: 'M6 8C38 10 68 22 94 32',
};

/** 带调写法反查是第几声；对不上就是 0，不画曲线 */
export function toneOf(speak: string, option: string): number {
  const base = speak.slice(0, -1);
  for (const tone of [1, 2, 3, 4]) {
    if (displaySyllable(`${base}${tone}`) === option) return tone;
  }
  return 0;
}

export function ToneCurve({ tone, dim }: { tone: number; dim?: boolean }) {
  const d = TONE_CURVE[tone];
  if (!d) return <span className="ladder__curve" />;
  return (
    <svg
      className={dim ? 'ladder__curve is-dim' : 'ladder__curve'}
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      aria-hidden
    >
      <path d={d} />
    </svg>
  );
}

/** 拼合题的题面：几张空牌 + 加号，说明「这些字母要拼成一个音」，但不透露是哪几张 */
export function PairSlots({ count }: { count: number }) {
  return (
    <div className="slots" aria-hidden>
      {Array.from({ length: Math.max(2, count) }).map((_, i) => (
        <span key={i} className="slots__part">
          {i > 0 && <i className="slots__plus">+</i>}
          <span className="slots__card" />
        </span>
      ))}
    </div>
  );
}
