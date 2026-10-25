/**
 * 草地开花：答对一朵，花留在原地。
 * 奖励长在场地里，不进进度条、不出数字——「还差几朵」是一种欠债感。
 */
const HUES = ['#f6a5c0', '#ffd166', '#a5c9f6', '#c9a5f6', '#f6b28a', '#8fd6b0'];

export type FlowerSlot = { x: number; y: number; rot: number; hue: string };

/** 花位按这一趟的题量一次算好；回炉插题不重排，否则花会挪位置 */
export function flowerSlots(total: number): FlowerSlot[] {
  return Array.from({ length: total }, (_, i) => ({
    x: 3 + (total === 1 ? 0 : (i * 94) / (total - 1)),
    y: 4 + [0, 9, 3, 13, 6, 1][i % 6],
    rot: [-6, 4, -2, 7, -4, 2][i % 6],
    hue: HUES[i % HUES.length],
  }));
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

export function FlowerBand({ slots, shown }: { slots: FlowerSlot[]; shown: number }) {
  return (
    <div className="band" aria-hidden>
      {slots.slice(0, shown).map((f, i) => (
        <div
          key={i}
          className="flower"
          style={{ left: `${f.x}%`, bottom: f.y, transform: `rotate(${f.rot}deg)` }}
        >
          <Flower hue={f.hue} />
        </div>
      ))}
    </div>
  );
}
