/**
 * 草地开花：答对一朵，花留在原地。
 * 奖励长在场地里，不进进度条、不出数字——「还差几朵」是一种欠债感。
 */
const HUES = ['#f6a5c0', '#ffd166', '#a5c9f6', '#c9a5f6', '#f6b28a', '#8fd6b0'];

/** 开花的样子。三档各两种，档内随机——固定三套动画，两周就会被看穿 */
export type Grow = 'open' | 'rise' | 'layer' | 'split' | 'tilt' | 'sink';

export type FlowerSlot = { x: number; y: number; rot: number; hue: string };

function mulberry(seed: number): () => number {
  let a = seed * 2654435761;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 花位按题量一次算好；回炉插题不重排，否则花会挪位置。
 *
 * 槽位的**几何**仍然均分（散开会重叠），但**分配顺序打乱**：不这样，花开的位置
 * 就是「第几朵」的函数，在他落手之前就已经定好了。颜色同理，且避开与前一朵同色。
 */
export function flowerSlots(total: number, seed = 1): FlowerSlot[] {
  const rand = mulberry(seed);
  const slots = Array.from({ length: total }, (_, i) => ({
    x: 3 + (total === 1 ? 0 : (i * 94) / (total - 1)),
    y: 4 + [0, 9, 3, 13, 6, 1][i % 6],
    rot: [-6, 4, -2, 7, -4, 2][i % 6],
    hue: HUES[i % HUES.length],
  }));

  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  slots.forEach((slot, i) => {
    let hue = HUES[Math.floor(rand() * HUES.length)];
    if (i > 0 && hue === slots[i - 1].hue) hue = HUES[(HUES.indexOf(hue) + 1) % HUES.length];
    slot.hue = hue;
  });
  return slots;
}

function Flower({ hue }: { hue: string }) {
  return (
    <svg viewBox="0 0 40 60" width="36" height="54" aria-hidden>
      <path d="M20 58V26" stroke="#7fae6a" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 44c-6 0-9-3-10-7 5-1 9 1 10 7Z" fill="#8fbc78" />
      <g fill={hue}>
        <circle cx="20" cy="12" r="7" />
        <circle cx="11" cy="19" r="7" />
        <circle cx="29" cy="19" r="7" />
        <circle cx="14" cy="28" r="7" />
        <circle cx="26" cy="28" r="7" />
      </g>
      <circle cx="20" cy="20" r="5" fill="#ffe08a" />
    </svg>
  );
}

type Props = { slots: FlowerSlot[]; shown: number; grows?: (Grow | undefined)[] };

export function FlowerBand({ slots, shown, grows }: Props) {
  return (
    <div className="band" aria-hidden>
      {slots.slice(0, shown).map((flower, i) => (
        <div
          key={i}
          className="flower"
          data-grow={grows?.[i] ?? 'open'}
          style={{ left: `${flower.x}%`, bottom: flower.y, transform: `rotate(${flower.rot}deg)` }}
        >
          <Flower hue={flower.hue} />
        </div>
      ))}
    </div>
  );
}
