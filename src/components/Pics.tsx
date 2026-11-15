/**
 * 英语科的图。
 *
 * 不是"一句话一张画"，而是"物体 × 颜色 × 尺寸 × 个数"：
 * 16 个物体撑起 48 个短语，颜色和个数是画出来的，不是另存一张图。
 *
 * 每个物体的主体用 `currentColor`——颜色是这一科要考的一块，不能被"物体的天然色"顶掉。
 * 深浅只用同一个颜色的透明度分层，所以换了颜色整张画一起换，不会剩下一块旧色。
 * 描边固定深棕，与豆子、花、站牌同一支笔。
 */
import type { ReactElement } from 'react';
import { EN_PICS } from '@/learn/enLesson';
import type { EnPhrase } from '@/learn/enLesson';

const DARK = '#4a3f33';

const ink = { stroke: DARK, strokeWidth: 3.2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

function Ball() {
  return (
    <>
      <circle cx="50" cy="52" r="33" fill="currentColor" {...ink} />
      <path d="M18 44c16 7 48 7 64 0" fill="none" stroke={DARK} strokeWidth="2.6" opacity="0.28" />
      <path d="M24 68c14 6 38 6 52 0" fill="none" stroke={DARK} strokeWidth="2.6" opacity="0.28" />
      <ellipse cx="37" cy="34" rx="7" ry="5.5" fill="#fff" opacity="0.5" />
    </>
  );
}

function Bear() {
  return (
    <>
      <circle cx="24" cy="26" r="12" fill="currentColor" {...ink} />
      <circle cx="76" cy="26" r="12" fill="currentColor" {...ink} />
      <circle cx="24" cy="26" r="6" fill={DARK} opacity="0.35" />
      <circle cx="76" cy="26" r="6" fill={DARK} opacity="0.35" />
      <circle cx="50" cy="56" r="33" fill="currentColor" {...ink} />
      <ellipse cx="50" cy="68" rx="18" ry="14" fill="#fff" opacity="0.45" />
      <ellipse cx="38" cy="50" rx="4" ry="4.6" fill={DARK} />
      <ellipse cx="62" cy="50" rx="4" ry="4.6" fill={DARK} />
      <ellipse cx="50" cy="64" rx="6" ry="4.6" fill={DARK} />
      <path d="M50 68v6M44 78c2.5 2.5 9.5 2.5 12 0" fill="none" stroke={DARK} strokeWidth="2.6" strokeLinecap="round" />
    </>
  );
}

function Car() {
  return (
    <>
      <path d="M12 62h76a6 6 0 0 0 6-6v-8a6 6 0 0 0-6-6H28l-9 12H12z" fill="currentColor" {...ink} />
      <path d="M30 42l7-10h22l6 10z" fill="#fff" opacity="0.5" {...ink} />
      <circle cx="30" cy="70" r="10" fill={DARK} opacity="0.75" />
      <circle cx="70" cy="70" r="10" fill={DARK} opacity="0.75" />
      <circle cx="30" cy="70" r="4" fill="#fff" opacity="0.8" />
      <circle cx="70" cy="70" r="4" fill="#fff" opacity="0.8" />
      <circle cx="80" cy="54" r="3.5" fill="#fff" opacity="0.6" />
    </>
  );
}

function Doll() {
  return (
    <>
      <path d="M50 46l16 36H34z" fill="currentColor" {...ink} />
      <path d="M36 58l-10 10M64 58l10 10" fill="none" stroke={DARK} strokeWidth="4" strokeLinecap="round" />
      <circle cx="50" cy="28" r="17" fill="currentColor" {...ink} />
      <path d="M33 24c1-12 33-12 34 0 1 5-4 3-6-1-4-7-18-7-22 0-2 4-7 6-6 1z" fill={DARK} opacity="0.5" />
      <ellipse cx="43" cy="29" rx="2.6" ry="3.2" fill={DARK} />
      <ellipse cx="57" cy="29" rx="2.6" ry="3.2" fill={DARK} />
      <path d="M45 36c2.6 2.6 7.4 2.6 10 0" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Block() {
  return (
    <>
      <path d="M22 34l28-13 28 13-28 13z" fill="currentColor" {...ink} />
      <path d="M22 34v32l28 13V47z" fill="currentColor" opacity="0.72" {...ink} />
      <path d="M78 34v32L50 79V47z" fill="currentColor" opacity="0.45" {...ink} />
      <circle cx="50" cy="34" r="5" fill="#fff" opacity="0.45" />
    </>
  );
}

function Train() {
  return (
    <>
      <path d="M14 66V44h44v22z" fill="currentColor" {...ink} />
      <path d="M58 66V30h18l8 20v16z" fill="currentColor" opacity="0.75" {...ink} />
      <rect x="28" y="26" width="12" height="18" rx="3" fill="currentColor" opacity="0.5" {...ink} />
      <rect x="64" y="36" width="14" height="12" rx="2" fill="#fff" opacity="0.55" {...ink} />
      <circle cx="28" cy="72" r="9" fill={DARK} opacity="0.75" />
      <circle cx="52" cy="72" r="9" fill={DARK} opacity="0.75" />
      <circle cx="74" cy="72" r="9" fill={DARK} opacity="0.75" />
      <circle cx="28" cy="72" r="3.4" fill="#fff" opacity="0.8" />
      <circle cx="52" cy="72" r="3.4" fill="#fff" opacity="0.8" />
      <circle cx="74" cy="72" r="3.4" fill="#fff" opacity="0.8" />
    </>
  );
}

function Kite() {
  return (
    <>
      <path d="M50 12l26 30-26 30-26-30z" fill="currentColor" {...ink} />
      <path d="M50 12v60M24 42h52" fill="none" stroke={DARK} strokeWidth="2.6" opacity="0.35" />
      <path d="M50 72c6 8-6 12 0 18" fill="none" stroke={DARK} strokeWidth="3" strokeLinecap="round" />
      <path d="M44 86l6 4 6-4M46 94l4 3 4-3" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Drum() {
  return (
    <>
      <rect x="20" y="30" width="60" height="42" rx="10" fill="currentColor" {...ink} />
      <ellipse cx="50" cy="30" rx="30" ry="10" fill="#fff" opacity="0.5" {...ink} />
      <path
        d="M22 44l10 8-10 8M78 44l-10 8 10 8"
        fill="none"
        stroke={DARK}
        strokeWidth="2.8"
        strokeLinejoin="round"
        opacity="0.45"
      />
      <path d="M58 26l12-16M42 26L30 10" fill="none" stroke={DARK} strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="72" cy="8" r="4.6" fill={DARK} />
      <circle cx="28" cy="8" r="4.6" fill={DARK} />
    </>
  );
}

function Apple() {
  return (
    <>
      <path d="M50 26c10-8 30-2 30 22 0 20-14 34-30 34S20 68 20 48c0-24 20-30 30-22z" fill="currentColor" {...ink} />
      <path d="M50 28c-2-10 2-16 8-18" fill="none" stroke={DARK} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M56 16c6-8 16-8 18-2-2 8-12 10-18 2z" fill="#7fb46a" {...ink} />
      <ellipse cx="36" cy="44" rx="6" ry="8" fill="#fff" opacity="0.4" transform="rotate(-18 36 44)" />
    </>
  );
}

function Candy() {
  return (
    <>
      <path d="M22 34l14 16-14 16-6-16zM78 34L64 50l14 16 6-16z" fill="currentColor" opacity="0.7" {...ink} />
      <ellipse cx="50" cy="50" rx="18" ry="16" fill="currentColor" {...ink} />
      <path d="M40 40c8 4 12 4 20 0M38 58c8-4 16-4 24 0" fill="none" stroke="#fff" strokeWidth="3" opacity="0.5" strokeLinecap="round" />
    </>
  );
}

function Cake() {
  return (
    <>
      <path d="M20 46h60v26a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="currentColor" {...ink} />
      <path d="M20 46c0-8 8-12 12-12 0-6 12-6 12 0 6-4 14 0 14 0s4-10 12-6c6 3 10 10 10 18" fill="currentColor" opacity="0.62" {...ink} />
      <path d="M20 58h60M20 68h60" fill="none" stroke={DARK} strokeWidth="2.4" opacity="0.25" />
      <circle cx="50" cy="20" r="6" fill="#e2574c" {...ink} />
      <path d="M50 14c-1-5 3-7 6-6" fill="none" stroke="#7fb46a" strokeWidth="2.8" strokeLinecap="round" />
    </>
  );
}

function Grape() {
  return (
    <>
      <path d="M50 22v-8" fill="none" stroke={DARK} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M50 16c7-9 18-7 20-1-3 8-14 9-20 1z" fill="#7fb46a" {...ink} />
      <g fill="currentColor" {...ink}>
        <circle cx="38" cy="34" r="10" />
        <circle cx="62" cy="34" r="10" />
        <circle cx="28" cy="52" r="10" />
        <circle cx="50" cy="52" r="10" />
        <circle cx="72" cy="52" r="10" />
        <circle cx="39" cy="70" r="10" />
        <circle cx="61" cy="70" r="10" />
      </g>
      <path d="M50 80c0 6-4 8-8 8" fill="none" stroke={DARK} strokeWidth="2.6" strokeLinecap="round" />
    </>
  );
}

function Dog() {
  return (
    <>
      <path d="M22 26c-8 2-10 20-2 30 4 5 10 2 10-4V28c0-6-4-4-8-2z" fill="currentColor" {...ink} />
      <path d="M78 26c8 2 10 20 2 30-4 5-10 2-10-4V28c0-6 4-4 8-2z" fill="currentColor" {...ink} />
      <circle cx="50" cy="48" r="28" fill="currentColor" {...ink} />
      <ellipse cx="50" cy="60" rx="15" ry="12" fill="#fff" opacity="0.45" />
      <ellipse cx="40" cy="42" rx="3.6" ry="4.2" fill={DARK} />
      <ellipse cx="60" cy="42" rx="3.6" ry="4.2" fill={DARK} />
      <ellipse cx="50" cy="56" rx="6" ry="4.6" fill={DARK} />
      <path d="M50 60v5M50 65c-4 4-9 2-9-2M50 65c4 4 9 2 9-2" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" />
    </>
  );
}

function Cat() {
  return (
    <>
      <path d="M34 44L27 16l21 13zM66 44l7-28-21 13z" fill="currentColor" {...ink} />
      <circle cx="50" cy="58" r="27" fill="currentColor" {...ink} />
      <ellipse cx="41" cy="54" rx="3.8" ry="4.8" fill={DARK} />
      <ellipse cx="59" cy="54" rx="3.8" ry="4.8" fill={DARK} />
      <path d="M46 65h8l-4 4z" fill={DARK} />
      <path d="M46 71c-3 3.4-7.4 1.4-7.4-2M54 71c3 3.4 7.4 1.4 7.4-2" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M22 56h11M22 64h11M78 56H67M78 64H67" fill="none" stroke={DARK} strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
    </>
  );
}

function Duck() {
  return (
    <>
      <ellipse cx="48" cy="64" rx="30" ry="22" fill="currentColor" {...ink} />
      <path d="M74 50c0-10 8-16 16-12v12z" fill="currentColor" opacity="0.8" {...ink} />
      <circle cx="42" cy="34" r="18" fill="currentColor" {...ink} />
      <path d="M25 32c-8 0-12 6-10 10 4 3 10 1 13-3z" fill="#f0a35e" {...ink} />
      <ellipse cx="38" cy="30" rx="2.8" ry="3.4" fill={DARK} />
      <path d="M30 74c10 6 26 6 36 0" fill="none" stroke={DARK} strokeWidth="2.6" opacity="0.3" strokeLinecap="round" />
      <path d="M56 42c4-2 8-2 10 1z" fill={DARK} opacity="0.4" />
    </>
  );
}

function Fish() {
  return (
    <>
      <path d="M74 52l18-16v32z" fill="currentColor" opacity="0.8" {...ink} />
      <ellipse cx="44" cy="52" rx="32" ry="22" fill="currentColor" {...ink} />
      <path d="M40 32c4-8 14-10 16-4z" fill="currentColor" opacity="0.7" {...ink} />
      <circle cx="28" cy="46" r="4" fill={DARK} />
      <path d="M14 58c4 2 8 2 12 0" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M46 44c8 4 8 12 0 16" fill="none" stroke={DARK} strokeWidth="2.6" opacity="0.35" strokeLinecap="round" />
    </>
  );
}

function Bus() {
  return (
    <>
      <rect x="12" y="30" width="76" height="40" rx="9" fill="currentColor" {...ink} />
      <rect x="20" y="38" width="18" height="14" rx="2" fill="#fff" opacity="0.72" />
      <rect x="44" y="38" width="18" height="14" rx="2" fill="#fff" opacity="0.72" />
      <rect x="68" y="38" width="12" height="14" rx="2" fill="#fff" opacity="0.72" />
      <circle cx="30" cy="72" r="8" fill={DARK} />
      <circle cx="70" cy="72" r="8" fill={DARK} />
      <circle cx="30" cy="72" r="3" fill="#fff" opacity="0.55" />
      <circle cx="70" cy="72" r="3" fill="#fff" opacity="0.55" />
    </>
  );
}

function Boat() {
  return (
    <>
      <path d="M12 60h76l-10 20H22z" fill="currentColor" {...ink} />
      <path d="M50 18v42" stroke={DARK} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M50 22c12 6 19 15 21 24H50z" fill="currentColor" {...ink} />
      <path d="M46 26c-10 6-16 15-18 20h18z" fill="currentColor" opacity="0.72" {...ink} />
    </>
  );
}

function Tree() {
  return (
    <>
      <rect x="45" y="58" width="10" height="28" rx="3" fill={DARK} opacity="0.6" />
      <circle cx="32" cy="52" r="15" fill="currentColor" {...ink} />
      <circle cx="68" cy="52" r="15" fill="currentColor" {...ink} />
      <circle cx="50" cy="38" r="22" fill="currentColor" {...ink} />
      <ellipse cx="40" cy="30" rx="7" ry="5" fill="#fff" opacity="0.35" />
    </>
  );
}

function Sheep() {
  return (
    <>
      <ellipse cx="50" cy="56" rx="31" ry="21" fill="currentColor" {...ink} />
      <circle cx="28" cy="44" r="10" fill="currentColor" {...ink} />
      <circle cx="50" cy="36" r="11" fill="currentColor" {...ink} />
      <circle cx="70" cy="46" r="9" fill="currentColor" {...ink} />
      <ellipse cx="77" cy="52" rx="10" ry="9" fill={DARK} opacity="0.78" />
      <circle cx="80" cy="50" r="1.8" fill="#fff" />
      <rect x="36" y="70" width="5" height="13" rx="2" fill={DARK} opacity="0.7" />
      <rect x="60" y="70" width="5" height="13" rx="2" fill={DARK} opacity="0.7" />
    </>
  );
}

function Flower() {
  return (
    <>
      <path d="M50 58v30" stroke="#5aa561" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M50 76c-8-1-13-5-15-10" stroke="#5aa561" strokeWidth="4.2" fill="none" strokeLinecap="round" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse
          key={angle}
          cx="50"
          cy="33"
          rx="10"
          ry="14"
          fill="currentColor"
          {...ink}
          transform={`rotate(${angle} 50 50)`}
        />
      ))}
      <circle cx="50" cy="50" r="9" fill="#f6c667" {...ink} />
    </>
  );
}

function Star() {
  return (
    <path
      d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z"
      fill="currentColor"
      {...ink}
    />
  );
}

export const SHAPES: Record<string, () => ReactElement> = {
  ball: Ball,
  bear: Bear,
  car: Car,
  doll: Doll,
  block: Block,
  train: Train,
  kite: Kite,
  drum: Drum,
  apple: Apple,
  candy: Candy,
  cake: Cake,
  grape: Grape,
  dog: Dog,
  cat: Cat,
  duck: Duck,
  fish: Fish,
  bus: Bus,
  boat: Boat,
  tree: Tree,
  sheep: Sheep,
  flower: Flower,
  star: Star,
};

/** 几句话里摆几个物体：三个已经不能在一条线上并排，只能折一行，否则每个都小到看不清 */
const SPAN: Record<number, number> = { 1: 88, 2: 46, 3: 42 };

/**
 * 一句话画成一张图：物体 × 颜色 × 尺寸 × 个数。
 *
 * 个数多时单个自然变小；"大/小"那一档是整组再缩放一次——两张大狗和三张小狗
 * 必须一眼看得出差别，只靠个数是分不出来的。
 */
export function Pic({ phrase }: { phrase: EnPhrase }) {
  // 字母关的选项就是一牌一个字：字母不是「物体 × 颜色 × 尺寸 × 个数」里的一样东西
  if (phrase.letter) {
    return (
      <span className="pic pic--letter">
        <span className="pic__letter">{phrase.letter}</span>
      </span>
    );
  }
  const Shape = SHAPES[phrase.obj] ?? Ball;
  const tint = (phrase.color ? EN_PICS.colors[phrase.color] : EN_PICS.plain[phrase.obj]) ?? DARK;
  const scale = phrase.size ? EN_PICS.sizes[phrase.size] : 1;
  const span = SPAN[phrase.n] ?? 44;
  return (
    <span className="pic" style={{ color: tint, ['--tint' as string]: tint, ['--pic-scale' as string]: scale }}>
      {Array.from({ length: phrase.n }, (_, i) => (
        <span key={i} className="pic__one" style={{ width: `${span}%` }}>
          <svg viewBox="0 0 100 100" aria-hidden>
            <Shape />
          </svg>
        </span>
      ))}
    </span>
  );
}
