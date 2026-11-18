/**
 * 原型：花园。`?garden` 打开。
 *
 * 一株对一关：识字 33 组 + 拼音 8 + 算术 6 + 英语 9 = 56 株。
 * 叶子 = 那一关里的单元，开花 = 已牢，黄叶 = 到期没复习。
 * 小动物 = 里程碑，只有五只，是这套体系里唯一会自己动的东西。
 */
import { useMemo, useState } from 'react';
import { CHAR_GROUPS } from '@/learn/charGroups';
import { PINYIN_LEVELS } from '@/learn/levels/pinyin';
import { MATH_LEVELS, unitsOf } from '@/learn/mathLesson';
import { EN_LEVELS, unitsOfEn } from '@/learn/enLesson';
import './garden-proto.css';

type Bank = 'char' | 'pinyin' | 'math' | 'en';

type Plant = {
  id: string;
  name: string;
  bank: Bank;
  /** 这一关有多少个单元 */
  units: number;
  x: number;
  y: number;
};

const ANCHOR: Record<Bank, { x: number; y: number; sx: number; sy: number }> = {
  char: { x: 48, y: 50, sx: 27, sy: 13 },
  pinyin: { x: 15, y: 62, sx: 9, sy: 11 },
  math: { x: 82, y: 60, sx: 7, sy: 8 },
  en: { x: 62, y: 82, sx: 15, sy: 7 },
};

/** 稳定的伪随机：每次刷新位置一样，不然每开一次就换个花园 */
function hash(i: number, salt = 1) {
  const a = Math.imul(i + salt * 977, 2654435761) >>> 0;
  return ((a ^ (a >>> 15)) >>> 0) / 4294967296;
}

function buildPlants(): Plant[] {
  const raw: Omit<Plant, 'x' | 'y'>[] = [
    ...CHAR_GROUPS.map((g) => ({
      id: `c-${g.name}`,
      name: g.name,
      bank: 'char' as Bank,
      units: g.levels.reduce((n, l) => n + l.chars.length, 0),
    })),
    ...PINYIN_LEVELS.map((l) => ({ id: l.id, name: l.title, bank: 'pinyin' as Bank, units: l.pool.length })),
    ...MATH_LEVELS.map((l) => ({ id: l.id, name: l.title, bank: 'math' as Bank, units: unitsOf(l).length })),
    ...EN_LEVELS.map((l) => ({ id: l.id, name: l.title, bank: 'en' as Bank, units: unitsOfEn(l).length })),
  ];

  const seen: Record<Bank, number> = { char: 0, pinyin: 0, math: 0, en: 0 };
  const total: Record<Bank, number> = { char: 0, pinyin: 0, math: 0, en: 0 };
  for (const p of raw) total[p.bank] += 1;

  return raw.map((p, i) => {
    const k = seen[p.bank]++;
    const a = ANCHOR[p.bank];
    // 一圈一圈往外铺：先中心，再外圈
    const ring = Math.sqrt((k + 0.5) / total[p.bank]);
    const ang = k * 2.39996 + hash(i, 3) * 0.9;
    const x = a.x + Math.cos(ang) * a.sx * ring + (hash(i, 5) - 0.5) * 3;
    const y = a.y + Math.sin(ang) * a.sy * ring * 0.75 + (hash(i, 7) - 0.5) * 2.4;
    return { ...p, x: Math.max(5, Math.min(95, x)), y: Math.max(36, Math.min(92, y)) };
  });
}

/* ---------------------------------------------------------------- 图纸 */

export function Gradients() {
  return (
    <svg className="gd__defs" aria-hidden>
      <defs>
        <radialGradient id="g-leaf" cx="32%" cy="24%" r="82%">
          <stop offset="0" stopColor="#b6e2a4" />
          <stop offset="55%" stopColor="#84c47a" />
          <stop offset="100%" stopColor="#5f9e5c" />
        </radialGradient>
        <radialGradient id="g-leaf-dry" cx="32%" cy="24%" r="82%">
          <stop offset="0" stopColor="#e2d69a" />
          <stop offset="55%" stopColor="#c9bd7d" />
          <stop offset="100%" stopColor="#a89a5f" />
        </radialGradient>
        <radialGradient id="g-berry" cx="32%" cy="24%" r="82%">
          <stop offset="0" stopColor="#ffd9a0" />
          <stop offset="55%" stopColor="#f4b06a" />
          <stop offset="100%" stopColor="#d98a45" />
        </radialGradient>
        <radialGradient id="g-petal" cx="34%" cy="26%" r="80%">
          <stop offset="0" stopColor="#ffd0e0" />
          <stop offset="60%" stopColor="#f6a5c0" />
          <stop offset="100%" stopColor="#d97fa2" />
        </radialGradient>
        <radialGradient id="g-petal2" cx="34%" cy="26%" r="80%">
          <stop offset="0" stopColor="#fff0bd" />
          <stop offset="60%" stopColor="#ffd166" />
          <stop offset="100%" stopColor="#e0a83c" />
        </radialGradient>
        <radialGradient id="g-cream" cx="32%" cy="24%" r="84%">
          <stop offset="0" stopColor="#fce2b0" />
          <stop offset="55%" stopColor="#f2c47c" />
          <stop offset="100%" stopColor="#dba25a" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** 一片叶子。全站不许描边——体积只靠渐变 */
function Leaf({ x, y, a, l, w, dry }: { x: number; y: number; a: number; l: number; w: number; dry: boolean }) {
  return (
    <path
      d={`M0 0C${-w} ${-l * 0.36} ${-w * 0.6} ${-l * 0.86} 0 ${-l}C${w * 0.6} ${-l * 0.86} ${w} ${-l * 0.36} 0 0Z`}
      transform={`translate(${x} ${y}) rotate(${a})`}
      fill={dry ? 'url(#g-leaf-dry)' : 'url(#g-leaf)'}
    />
  );
}

function Bloom({ x, y, s, warm }: { x: number; y: number; s: number; warm: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy="-4.6" rx="3.6" ry="5" fill={warm ? 'url(#g-petal2)' : 'url(#g-petal)'} transform={`rotate(${a})`} />
      ))}
      <circle r="2.4" fill="#ffe08a" />
    </g>
  );
}

/**
 * 一株植物。`p` = 这一关学会了多少（0–1），`dry` = 有到期没复习的。
 * 四种形状对应四科：识字阔叶、拼音细禾、算术圆果、英语花丛。
 */
export function PlantShape({ bank, p, dry, v }: { bank: Bank; p: number; dry: boolean; v: number }) {
  const h = (16 + p * 40) * (v === 1 ? 1.35 : v === 2 ? 0.78 : 1);
  const n = dry ? '#a89a5f' : '#5f9e5c';

  if (bank === 'pinyin') {
    // 细高的禾草：每一根代表一撮音节
    const blades = 3 + Math.round(p * 5);
    return (
      <g>
        {Array.from({ length: blades }, (_, i) => {
          const a = (i - (blades - 1) / 2) * 9;
          return (
            <g key={i}>
              <path
                d={`M30 78C${30 + a * 0.2} ${78 - h * 0.6} ${30 + a * 0.7} ${78 - h} ${30 + a} ${78 - h - 4}`}
                stroke={n}
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
                opacity={0.9}
              />
              {p > 0.45 && <ellipse cx={30 + a} cy={78 - h - 6} rx="1.7" ry="3.4" fill={dry ? '#c9bd7d' : '#9dd894'} />}
            </g>
          );
        })}
      </g>
    );
  }

  if (bank === 'math') {
    const r = 6 + p * 10;
    return (
      <g>
        <path d="M30 78V70" stroke={n} strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="30" cy={70 - r * 0.7} rx={r} ry={r * 0.86} fill={dry ? 'url(#g-leaf-dry)' : 'url(#g-leaf)'} />
        {p > 0.42 &&
          [0, 1, 2].map((i) => (
            <circle key={i} cx={30 + (i - 1) * (r * 0.72)} cy={70 - r * 0.7 + (i % 2 ? -r * 0.3 : r * 0.34)} r={2.4 + p * 1.4} fill="url(#g-berry)" />
          ))}
      </g>
    );
  }

  if (bank === 'en') {
    const stems = 2 + Math.round(p * 3);
    return (
      <g>
        {Array.from({ length: stems }, (_, i) => {
          const a = (i - (stems - 1) / 2) * 11;
          const top = 78 - h * (0.72 + hash(i, 11) * 0.3);
          return (
            <g key={i}>
              <path d={`M30 78C${30 + a * 0.4} ${78 - (78 - top) * 0.6} ${30 + a} ${top + 8} ${30 + a} ${top}`} stroke={n} strokeWidth="2" fill="none" strokeLinecap="round" />
              <Leaf x={30 + a * 0.5} y={78 - (78 - top) * 0.45} a={a * 1.4 + 40} l={6 + p * 3} w={2.6} dry={dry} />
              {p > 0.5 && <Bloom x={30 + a} y={top} s={0.5 + p * 0.4} warm={i % 2 === 0} />}
            </g>
          );
        })}
      </g>
    );
  }

  // 识字：三种长相轮着来——圆灌木 / 小树 / 矮丛
  if (v === 2) {
    const n2 = 5 + Math.round(p * 7);
    return (
      <g>
        {Array.from({ length: n2 }, (_, i) => {
          const a = (i / n2) * Math.PI * 2;
          return (
            <ellipse
              key={i}
              cx={30 + Math.cos(a) * (8 + p * 10)}
              cy={74 + Math.sin(a) * (3 + p * 4)}
              rx={6 + p * 5}
              ry={4 + p * 3.4}
              fill={dry ? 'url(#g-leaf-dry)' : 'url(#g-leaf)'}
              opacity={0.95}
            />
          );
        })}
        {p > 0.5 && <Bloom x={30} y={72} s={0.45 + p * 0.35} warm={false} />}
      </g>
    );
  }
  if (v === 1) {
    return (
      <g>
        <path d={`M30 78V${78 - h * 0.92}`} stroke={n} strokeWidth="2.6" strokeLinecap="round" />
        {[0, 1, 2, 3].map((i) => {
          const a = -140 + i * 34;
          return <Leaf key={i} x={30} y={78 - h * (0.62 + i * 0.1)} a={a} l={7 + p * 6} w={3.2 + p * 1.4} dry={dry} />;
        })}
        {p > 0.45 && <Bloom x={30} y={78 - h * 0.95} s={0.5 + p * 0.4} warm={false} />}
      </g>
    );
  }

  // 识字：一团阔叶。叶子多，因为它一关里有十几个字
  const blobs = 3 + Math.round(p * 6);
  const leaves = 2 + Math.round(p * 6);
  return (
    <g>
      <path d={`M30 78V${78 - h * 0.55}`} stroke={n} strokeWidth="3.2" strokeLinecap="round" />
      {Array.from({ length: blobs }, (_, i) => {
        const a = (i / blobs) * Math.PI * 2 + 0.4;
        const rad = h * 0.3 * (0.5 + hash(i, 13));
        return (
          <ellipse
            key={i}
            cx={30 + Math.cos(a) * rad}
            cy={78 - h * 0.62 + Math.sin(a) * rad * 0.8}
            rx={5 + p * 5}
            ry={4 + p * 4}
            fill={dry ? 'url(#g-leaf-dry)' : 'url(#g-leaf)'}
            opacity={0.95}
          />
        );
      })}
      {Array.from({ length: leaves }, (_, i) => (
        <Leaf
          key={i}
          x={30 + (hash(i, 17) - 0.5) * h * 0.6}
          y={78 - h * (0.4 + hash(i, 19) * 0.5)}
          a={(hash(i, 23) - 0.5) * 150}
          l={5 + p * 4}
          w={2.4}
          dry={dry}
        />
      ))}
      {p > 0.5 && <Bloom x={30} y={78 - h * 0.86} s={0.45 + p * 0.4} warm={false} />}
    </g>
  );
}

/* ---------------------------------------------------------------- 小动物 */

type AnimalKind = 'bird' | 'rabbit' | 'hedgehog' | 'squirrel' | 'snail';

const ANIMALS: { kind: AnimalKind; at: number; x: number; y: number; hint: string }[] = [
  { kind: 'snail', at: 0.12, x: 26, y: 86, hint: '连续来 7 天，蜗牛搬进来' },
  { kind: 'bird', at: 0.28, x: 70, y: 36, hint: '拼音全部已稳，小鸟来了' },
  { kind: 'hedgehog', at: 0.48, x: 86, y: 76, hint: '算术全部已稳，刺猬来了' },
  { kind: 'rabbit', at: 0.72, x: 40, y: 78, hint: '识字全部已稳，兔子住下了' },
  { kind: 'squirrel', at: 0.9, x: 58, y: 46, hint: '英语全部已稳，松鼠来了' },
];

function Animal({ kind }: { kind: AnimalKind }) {
  if (kind === 'bird') {
    return (
      <g>
        <ellipse cx="0" cy="0" rx="7" ry="5.6" fill="url(#g-cream)" />
        <path d="M-2 -4C4 -8 10 -6 11 -1 5 -2 1 -1 -2 1Z" fill="#8ecb7e" opacity="0.9" />
        <circle cx="4.6" cy="-1.6" r="1.3" fill="#4a3f33" />
        <path d="M7.6 -1.2l3.2 1.2-3.2 1.2Z" fill="#e0a83c" />
      </g>
    );
  }
  if (kind === 'rabbit') {
    return (
      <g>
        <ellipse cx="0" cy="0" rx="7.4" ry="6.4" fill="url(#g-cream)" />
        <ellipse cx="-3.2" cy="-7" rx="1.9" ry="5" fill="url(#g-cream)" />
        <ellipse cx="2.4" cy="-7.4" rx="1.9" ry="5" fill="url(#g-cream)" />
        <circle cx="-2" cy="-1" r="1.1" fill="#4a3f33" />
        <circle cx="2.6" cy="-1" r="1.1" fill="#4a3f33" />
        <path d="M-.6 2.4c.8.9 1.8.9 2.6 0" stroke="#4a3f33" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (kind === 'hedgehog') {
    return (
      <g>
        <ellipse cx="0" cy="0" rx="8" ry="6" fill="#a8834f" />
        <ellipse cx="3.4" cy="1" rx="4.4" ry="4.2" fill="url(#g-cream)" />
        <circle cx="5" cy="-0.6" r="1" fill="#4a3f33" />
        <circle cx="-1.6" cy="-3.4" r="2.6" fill="#c9a06a" opacity="0.7" />
        <circle cx="-5" cy="0.6" r="2.2" fill="#c9a06a" opacity="0.7" />
      </g>
    );
  }
  if (kind === 'squirrel') {
    return (
      <g>
        <path d="M4 -2C11 -8 12 4 5 6 8 1 7 -1 4 -2Z" fill="#d9a86a" />
        <ellipse cx="0" cy="0" rx="6" ry="5.4" fill="url(#g-cream)" />
        <circle cx="2.6" cy="-1.2" r="1.2" fill="#4a3f33" />
        <path d="M-1 2.2c.7.8 1.6.8 2.3 0" stroke="#4a3f33" strokeWidth="0.9" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  return (
    <g>
      <path d="M-8 4C-8 -2 -3 -4 2 -3" stroke="#d9b58a" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="4.4" cy="-1" rx="5.4" ry="4.6" fill="url(#g-cream)" />
      <circle cx="6.2" cy="-4.6" r="1.1" fill="#4a3f33" />
      <circle cx="2.4" cy="-5.4" r="1.1" fill="#4a3f33" />
    </g>
  );
}

/* ---------------------------------------------------------------- 页面 */

export function GardenProto() {
  const plants = useMemo(buildPlants, []);
  const [progress, setProgress] = useState(0.55);
  const [dry, setDry] = useState(0.15);
  const [picked, setPicked] = useState<Plant | null>(null);

  const alive = ANIMALS.filter((a) => progress >= a.at);

  return (
    <div className="gd-page">
      <Gradients />

      <div className="proto__bar">
        <div className="proto__group">
          <em>花园长到</em>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(progress * 100)}
            onChange={(e) => setProgress(Number(e.target.value) / 100)}
          />
          <em>{Math.round(progress * 100)}%</em>
        </div>
        <div className="proto__group">
          <em>没复习（黄叶）</em>
          <input type="range" min={0} max={80} value={Math.round(dry * 100)} onChange={(e) => setDry(Number(e.target.value) / 100)} />
          <em>{Math.round(dry * 100)}%</em>
        </div>
        <div className="proto__group">
          <em>小动物 {alive.length}/5</em>
        </div>
      </div>

      <div className="gd" onClick={() => setPicked(null)}>
        <div className="gd__sky" />
        <div className="gd__far" />
        <div className="gd__mid" />
        <div className="gd__fence">
          {Array.from({ length: 26 }, (_, i) => (
            <i key={i} style={{ left: `${2 + i * 3.8}%` }} />
          ))}
        </div>
        <div className="gd__beds">
          <span style={{ left: '48%', top: '50%', width: '58%', height: '34%' }} />
          <span style={{ left: '15%', top: '62%', width: '22%', height: '26%' }} />
          <span style={{ left: '82%', top: '60%', width: '18%', height: '22%' }} />
          <span style={{ left: '62%', top: '82%', width: '32%', height: '20%' }} />
        </div>
        <div className="gd__path" />

        {plants.map((plant, i) => {
          const scale = 0.72 + (plant.y / 100) * 0.86 + hash(i, 41) * 0.22;
          const p = Math.max(0, Math.min(1, progress * 1.3 - hash(i, 29) * 0.3));
          const isDry = hash(i, 31) < dry;
          return (
            <button
              key={plant.id}
              type="button"
              className="gd__plant"
              style={{
                left: `${plant.x}%`,
                top: `${plant.y}%`,
                transform: `translate(-50%, -100%) scale(${scale})`,
                zIndex: Math.round(plant.y * 10),
              }}
              onClick={(e) => {
                e.stopPropagation();
                setPicked(plant);
              }}
              aria-label={plant.name}
            >
              <svg viewBox="0 0 60 80">
                <PlantShape bank={plant.bank} p={p} dry={isDry} v={i % 3} />
              </svg>
            </button>
          );
        })}

        {alive.map((a) => (
          <div
            key={a.kind}
            className="gd__animal"
            style={{
              left: `${a.x}%`,
              top: `${a.y}%`,
              transform: `translate(-50%, -50%) scale(${0.55 + (a.y / 100) * 0.8})`,
              zIndex: Math.round(a.y * 10) + 1,
            }}
          >
            <svg viewBox="-16 -16 32 32">
              <Animal kind={a.kind} />
            </svg>
          </div>
        ))}

        <div className="gd__near" />

        {picked && (
          <div className="gd__card" onClick={(e) => e.stopPropagation()}>
            <b>{picked.name}</b>
            <span>
              这里面有 {picked.units} 个，已经稳了{' '}
              {Math.round(picked.units * Math.max(0, Math.min(1, progress * 1.3 - hash(plants.indexOf(picked), 29) * 0.3)))}{' '}
              个
            </span>
          </div>
        )}

        <p className="gd__hint">
          {alive.length ? `还有 ${5 - alive.length} 只小动物没来` : '还没有小动物，先把它种起来'}
        </p>
      </div>
    </div>
  );
}
