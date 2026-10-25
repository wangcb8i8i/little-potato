import type { Question } from '@/learn/types';
import { toneOf } from '@/components/Stage';
import { SpeakerGlyph } from '@/components/Glyph';
import { CharIcon } from '@/components/CharIcon';

const HUES = ['#f6a5c0', '#ffd166', '#a5c9f6', '#c9a5f6', '#f6b28a', '#8fd6b0'];

export type FlowerSlot = { x: number; y: number; rot: number; hue: string };

/**
 * 花位按「这一次课一共几道题」一次算好，花只往空位上长。
 * 已经开的花永远不挪位置——挪了，孩子会觉得「这不是我种的那一朵」。
 */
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

const TICK_PERCENT = (n: number) => ((n + 0.5) / 21) * 100;

type MathProps = {
  q: Extract<Question, { kind: 'math' }>;
  wrong: number[];
  solved: number | null;
  onPick: (value: number) => void;
  onReplay: () => void;
};

export function MathRoad({ q, wrong, solved, onPick, onReplay }: MathProps) {
  const dir = q.op === '+' ? '往前走' : '往回走';
  const options = [...q.options].sort((a, b) => a - b);
  // 相邻两格的两个圆会重叠，后一个抬高半个身位，读起来仍然是「同一格上的第二块牌子」
  const lifted = new Set<number>();
  let previousLifted = false;
  for (let i = 1; i < options.length; i += 1) {
    const adjacent = options[i] - options[i - 1] === 1;
    if (adjacent && !previousLifted) {
      lifted.add(options[i]);
      previousLifted = true;
    } else {
      previousLifted = false;
    }
  }
  const hopFrom = Math.min(q.a, solved ?? q.a);
  const hopTo = Math.max(q.a, solved ?? q.a);

  return (
    <>
      <div className="qrow">
        <div className="qbox">
          {q.a} {q.op === '+' ? '+' : '−'} {q.b}
          <small>
            {dir} {q.b} 格
          </small>
        </div>
        <button type="button" className="ear ear--sm" onClick={onReplay} aria-label="再听一遍">
          <SpeakerGlyph size={21} />
        </button>
      </div>
      <div className="road-wrap">
        <div className="road">
          <div className="ticks">
            {Array.from({ length: 21 }, (_, k) => (
              <div key={k} className={k % 5 === 0 ? 'tick is-major' : 'tick'}>
                <b>{k}</b>
              </div>
            ))}
          </div>
        </div>
        {solved !== null && (
          <div
            className="road-hop"
            style={{
              left: `${TICK_PERCENT(hopFrom)}%`,
              width: `${TICK_PERCENT(hopTo) - TICK_PERCENT(hopFrom)}%`,
            }}
          />
        )}
        <div className="road-walker" style={{ left: `${TICK_PERCENT(solved ?? q.a)}%` }}>
          <Bean />
        </div>
        {options.map((value) => {
          const cls = [
            'pad',
            lifted.has(value) ? 'is-lifted' : '',
            solved === value ? 'is-right' : '',
            wrong.includes(value) ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={value}
              type="button"
              className={cls}
              style={{ left: `${TICK_PERCENT(value)}%` }}
              onClick={() => onPick(value)}
              disabled={solved !== null || wrong.includes(value)}
            >
              {value}
            </button>
          );
        })}
      </div>
    </>
  );
}

type TrackProps = {
  smPool: string[];
  ymPool: string[];
  picked: { sm: string | null; ym: string | null };
  result: string | null;
  solved: boolean;
  onPick: (kind: 'sm' | 'ym', value: string) => void;
  onReplay: () => void;
};

export function PinyinTrack({ smPool, ymPool, picked, result, solved, onPick, onReplay }: TrackProps) {
  return (
    <>
      <div className="prompt">
        <button type="button" className="ear" onClick={onReplay} aria-label="再听一遍">
          <SpeakerGlyph size={26} />
        </button>
        <span>听一听，把它拼出来</span>
      </div>
      <div className="board">
        <div className="siding">
          <span>声母</span>
          {smPool.map((s) => (
            <button
              key={s}
              type="button"
              className={picked.sm === s ? 'blk is-picked' : 'blk'}
              onClick={() => onPick('sm', s)}
              disabled={solved}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="railbox">
          <div className="rail" />
          <div className="merge">
            <div className={picked.sm ? 'slot is-on' : 'slot'}>{picked.sm ?? '?'}</div>
            <span className="merge__arrow">+</span>
            <div className={picked.ym ? 'slot is-on' : 'slot'}>{picked.ym ?? '?'}</div>
            <span className="merge__arrow">→</span>
            <div className={solved ? 'out is-on' : 'out'}>{result ?? '?'}</div>
          </div>
        </div>
        <div className="siding">
          <span>韵母</span>
          {ymPool.map((s) => (
            <button
              key={s}
              type="button"
              className={picked.ym === s ? 'blk is-picked' : 'blk'}
              onClick={() => onPick('ym', s)}
              disabled={solved}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

type PickProps = {
  options: string[];
  wrong: number[];
  solvedIndex: number | null;
  answer: number;
  onPick: (index: number) => void;
  onReplay: () => void;
};

/** 听音选形：四块牌子立在轨道边上。没有「拼合」可分的音节走这一型 */
export function PinyinPick({ options, wrong, solvedIndex, onPick, onReplay }: PickProps) {
  return (
    <>
      <div className="prompt">
        <button type="button" className="ear" onClick={onReplay} aria-label="再听一遍">
          <SpeakerGlyph size={26} />
        </button>
        <span>听一听，是哪一个</span>
      </div>
      <div className="pickrail">
        <div className="pickrail__line" />
        {options.map((opt, i) => {
          const cls = [
            'pickrail__card',
            solvedIndex === i ? 'is-right' : '',
            wrong.includes(i) ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={`${opt}-${i}`}
              type="button"
              className={cls}
              onClick={() => onPick(i)}
              disabled={solvedIndex !== null || wrong.includes(i)}
            >
              <span>{opt}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

const LANE_PATH: Record<number, string> = {
  1: 'M112 48 H 800',
  2: 'M112 74 Q 470 70 800 16',
  3: 'M112 26 Q 300 86 470 66 Q 640 44 800 14',
  4: 'M112 14 Q 430 20 800 82',
};

type ToneProps = {
  speak: string;
  options: string[];
  wrong: string[];
  solved: boolean;
  onPick: (option: string) => void;
  onReplay: () => void;
};

/** 声调题：答案不是「哪个字母」，而是「声音走的是哪条路」——音高走向本身就是判据 */
export function PinyinTone({ speak, options, wrong, solved, onPick, onReplay }: ToneProps) {
  const lanes = [1, 2, 3, 4]
    .map((tone) => ({ tone, option: options.find((o) => toneOf(speak, o) === tone) }))
    .filter((lane): lane is { tone: number; option: string } => Boolean(lane.option));

  return (
    <>
      <div className="prompt">
        <button type="button" className="ear" onClick={onReplay} aria-label="再听一遍">
          <SpeakerGlyph size={26} />
        </button>
        <span>听一听，声音走的是哪一条路</span>
      </div>
      <div className="lanes">
        {lanes.map(({ tone, option }) => {
          const cls = [
            'lane',
            solved && options.length >= 0 ? '' : '',
            wrong.includes(option) ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={tone}
              type="button"
              className={cls}
              onClick={() => onPick(option)}
              disabled={solved || wrong.includes(option)}
            >
              <svg viewBox="0 0 880 96" preserveAspectRatio="none" aria-hidden>
                <path d={LANE_PATH[tone]} vectorEffect="non-scaling-stroke" />
              </svg>
              <em className="lane__opt">{option}</em>
              <span>{['一声', '二声', '三声', '四声'][tone - 1]}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}

const SPOTS = [
  { x: 5, y: 8, r: -4 },
  { x: 64, y: 4, r: 3 },
  { x: 10, y: 58, r: 5 },
  { x: 68, y: 54, r: -3 },
  { x: 38, y: 32, r: 2 },
  { x: 36, y: 70, r: -2 },
];

type CharProps = {
  options: string[];
  wrong: string[];
  solved: string | null;
  /** 看图选字时，场中央立着的那张图 */
  iconPaths?: string[];
  onPick: (ch: string) => void;
  onReplay: (() => void) | null;
};

/** 识字：字形散在场地里，孩子要走过去把它找出来，而不是在列表里挑 */
export function CharField({ options, wrong, solved, iconPaths, onPick, onReplay }: CharProps) {
  return (
    <>
      <div className="prompt">
        {onReplay ? (
          <button type="button" className="ear" onClick={onReplay} aria-label="再听一遍">
            <SpeakerGlyph size={26} />
          </button>
        ) : null}
        <span>{iconPaths ? '看图，走过去找出那个字' : '听一听，走过去找出那个字'}</span>
      </div>
      <div className="field">
        {iconPaths ? (
          <div className="field__sign">
            <CharIcon paths={iconPaths} size={132} />
          </div>
        ) : null}
        {options.map((ch, i) => {
          const spot = SPOTS[i % SPOTS.length];
          const cls = [
            'glyph',
            solved === ch ? 'is-right' : '',
            wrong.includes(ch) ? 'is-wrong' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={ch}
              type="button"
              className={cls}
              style={{ left: `${spot.x}%`, top: `${spot.y}%`, transform: `rotate(${spot.r}deg)` }}
              onClick={() => onPick(ch)}
              disabled={solved !== null}
            >
              {ch}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function TeachCard({
  q,
  onNext,
  onReplay,
}: {
  q: Extract<Question, { kind: 'py-teach' } | { kind: 'char-teach' }>;
  onNext: () => void;
  onReplay: () => void;
}) {
  return (
    <>
      <div className="prompt">
        <button type="button" className="ear ear--sm" onClick={onReplay} aria-label="再听一遍">
          <SpeakerGlyph size={21} />
        </button>
        <span>先看一遍，跟着读</span>
      </div>
      <button type="button" className="teach" onClick={onNext}>
        {q.kind === 'char-teach' ? (
          <>
            {q.paths ? <CharIcon paths={q.paths} size={96} /> : null}
            <span className="teach__char">{q.char}</span>
          </>
        ) : (
          <span className="teach__parts">
            {q.parts}
            <b>→</b>
            {q.display}
          </span>
        )}
        <span className="teach__tip">点一下，看下一个</span>
      </button>
    </>
  );
}

export function Bean() {
  return (
    <svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden>
      <ellipse cx="32" cy="36" rx="20" ry="23" fill="#f3c78b" stroke="#e0ac6c" strokeWidth="1.5" />
      <circle cx="25" cy="33" r="2.6" fill="#4a3521" />
      <circle cx="39" cy="33" r="2.6" fill="#4a3521" />
      <path d="M26 41q6 5 12 0" stroke="#4a3521" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <circle cx="20" cy="39" r="3.6" fill="#f0a9a0" opacity=".55" />
      <circle cx="44" cy="39" r="3.6" fill="#f0a9a0" opacity=".55" />
      <path d="M32 13v-5" stroke="#6aa84f" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M32 10c4-5 9-4 10-2-2 4-6 5-10 4z" fill="#6aa84f" />
    </svg>
  );
}
