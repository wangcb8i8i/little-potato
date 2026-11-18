/**
 * 剪纸拼贴的一版，`?paper`。
 *
 * 为什么这个风格可靠：它要的四样东西代码都能给满分——
 * 硬边（路径）、平色（不许渐变）、一块投影（drop-shadow）、一层纸纹（贴图乘上去）。
 * 而水彩要的那四样（渗边、手感、取舍、留白）全在代码能力之外。
 *
 * 这条风格的全部功夫在**构图与配色**，不在"像不像画出来的"。
 */
import { useEffect, useMemo, useState } from 'react';
import { Bean } from '@/components/Bean';
import './paper.css';

export type LeafState = 'empty' | 'new' | 'deep' | 'dry' | 'dead';
export type Leaf = { state: LeafState; fate: 'keep' | 'forget' };

/**
 * 叶位按序号排：i 越大越靠梢，左右交替。
 * 写死一组坐标会让前几片挤在根部——而"越长越满"正是这个画面要说的事。
 */
export const slotOf = (i: number): [number, number, number, number] => [
  0.14 + i * 0.062,
  i % 2 === 0 ? -1 : 1,
  (i % 2 === 0 ? -1 : 1) * (46 + (i % 4) * 9),
  ((i % 5) - 2) * 2.2,
];

const QUESTIONS = [
  { py: 'kǒu', answer: '口', opts: ['口', '日', '木', '山'] },
  { py: 'mù', answer: '木', opts: ['木', '本', '水', '火'] },
  { py: 'rì', answer: '日', opts: ['日', '目', '白', '田'] },
  { py: 'shǒu', answer: '手', opts: ['手', '毛', '耳', '目'] },
  { py: 'shān', answer: '山', opts: ['山', '出', '土', '士'] },
];

const DAWN = {
  first: ['一只蜗牛爬过来 —— 你连着来了 7 天', '这一丛已经有三片叶子是深绿的了', '今天可以去教它新的东西'],
  back: ['你来了', '昨晚长的叶子，现在知道哪几片是真的了', '记得的变深，忘了的蔫掉'],
  lapse: ['三天没来', '有几片叶尖黄了 —— 它们想你了', '这一丛还在，小动物也还在'],
};

const initial = (): Leaf[] =>
  Array.from({ length: 12 }, (_, i) => ({
    state: i < 3 ? 'deep' : 'empty',
    fate: (i * 7) % 5 === 0 ? 'forget' : 'keep',
  }));

/* ---------------------------------------------------------------- 剪纸零件 */

/**
 * 一片剪出来的叶子。零渐变——纸就是一块平色。
 * 叶柄在 (0,0)，往上长到 -74。深色那条是中脉，另一张更小的纸片贴上去。
 */
export function LeafPiece({ state }: { state: LeafState }) {
  if (state === 'empty' || state === 'dead') {
    return null;
  }
  return (
    <g className={`pc-leaf pc-leaf--${state}`}>
      <path className="pc-leaf__body" d="M0 0C-16 -14 -22 -40 0 -74C22 -40 16 -14 0 0Z" />
      <path className="pc-leaf__rib" d="M0 -8C-2.4 -24 -2.4 -46 0 -62C2.4 -46 2.4 -24 0 -8Z" />
    </g>
  );
}

/** 一丛：几张叶子叠着贴，谁也不完全盖住谁，投影让它们分出前后 */
export function Bush({ variant }: { variant: 0 | 1 | 2 }) {
  // 一团纸叶子：位置收得紧、数量够多、后排更小更暗，才叠得出体积
  const layout: [number, number, number, number][] =
    variant === 0
      ? [
          [-26, 10, -72, 0.86],
          [22, 6, 64, 0.9],
          [-4, -4, -14, 1.0],
          [34, 18, 80, 0.74],
          [-38, 20, -86, 0.72],
          [8, 18, 26, 0.84],
          [-16, -18, -42, 0.9],
          [16, -16, 34, 0.86],
          [-2, 22, 4, 0.78],
        ]
      : variant === 1
        ? [
            [-22, 8, -64, 0.9],
            [20, 2, 58, 0.94],
            [-2, -10, -8, 1.04],
            [32, 14, 76, 0.76],
            [-34, 16, -80, 0.74],
            [12, 20, 22, 0.8],
            [-14, -22, -38, 0.88],
            [14, -20, 30, 0.84],
          ]
        : [
            [-24, 12, -70, 0.82],
            [20, 8, 62, 0.86],
            [-4, -2, -10, 0.96],
            [30, 20, 82, 0.7],
            [-36, 22, -84, 0.68],
            [6, 20, 20, 0.78],
            [-14, -16, -40, 0.82],
            [12, -14, 28, 0.8],
          ];
  return (
    <g className={`pc-bush pc-bush--${variant}`} transform="translate(120 210)">
      {layout.map(([x, y, r, s], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
          <LeafPiece state={variant === 2 ? 'dry' : i % 3 === 2 ? 'new' : 'deep'} />
        </g>
      ))}
    </g>
  );
}

/** 蜗牛：两片纸——壳一个圆、身子一条弯 */
function Snail({ x, y }: { x: number; y: number }) {
  return (
    <g className="pc-snail" transform={`translate(${x} ${y})`}>
      <path className="pc-snail__body" d="M-26 10C-26 0 -16 -5 -4 -4L4 -4" />
      <circle className="pc-snail__shell" cx="10" cy="-6" r="15" />
      <circle className="pc-snail__ring" cx="10" cy="-6" r="9" />
      <circle className="pc-snail__ring" cx="10" cy="-6" r="3.4" />
      <path className="pc-snail__horn" d="M4 -18L1 -27M10 -20L11 -29" />
    </g>
  );
}

/** 一株：茎 + 叶。茎随叶子数长高，叶沿茎排 */
export function Plant({ leaves, scale = 1 }: { leaves: Leaf[]; scale?: number }) {
  const grown = leaves.filter((l) => l.state !== 'empty' && l.state !== 'dead').length;
  // 叶片能铺到多高，茎就长多高——两个坐标系统一是"越长越满"的前提
  const tMax = 0.14 + Math.max(0, grown - 1) * 0.062;
  const span = tMax + 0.14;
  const stemH = 60 + span * 170;

  return (
    <svg className="pc-plant" viewBox="-110 -230 220 260" style={{ transform: `scale(${scale})` }}>
      <g className="pc-stem">
        <path d={`M0 16C-2 ${16 - stemH * 0.5} -1 ${16 - stemH * 0.8} 0 ${16 - stemH}`} />
      </g>
      {leaves.map((l, i) => {
        if (l.state === 'empty' || l.state === 'dead') return null;
        const [t, side, rot, jit] = slotOf(i);
        const y = 16 - (t / span) * stemH;
        const x = side * (14 + (i % 3) * 3);
        return (
          <g
            key={i}
            className={`pc-slot pc-slot--${l.state}`}
            data-i={i}
            transform={`translate(${x} ${y}) rotate(${rot + jit}) scale(${0.72 + (i % 4) * 0.07})`}
          >
            <LeafPiece state={l.state} />
          </g>
        );
      })}
    </svg>
  );
}

/* ---------------------------------------------------------------- 页面 */

export function PaperFlow() {
  const [stage, setStage] = useState<'dawn' | 'garden' | 'lesson' | 'end'>('dawn');
  const [seq, setSeq] = useState(0);
  const [day, setDay] = useState(1);
  const [leaves, setLeaves] = useState<Leaf[]>(initial);
  const [line, setLine] = useState(0);
  const [lapsed, setLapsed] = useState(false);

  const script = day === 1 ? DAWN.first : lapsed ? DAWN.lapse : DAWN.back;

  useEffect(() => {
    if (stage !== 'dawn') return;
    setLine(0);
    const id = window.setInterval(() => setLine((n) => (n + 1 >= script.length ? n : n + 1)), 1400);
    return () => window.clearInterval(id);
  }, [stage, seq, script.length]);

  useEffect(() => {
    if (stage !== 'dawn') return;
    const ids = leaves.map((l, i) =>
      l.state === 'new'
        ? window.setTimeout(
            () =>
              setLeaves((prev) =>
                prev.map((p, j) => (j === i && p.state === 'new' ? { ...p, state: p.fate === 'keep' ? 'deep' : 'dead' } : p)),
              ),
            900 + i * 140,
          )
        : 0,
    );
    return () => ids.forEach((id) => id && window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, seq]);

  const [qi, setQi] = useState(0);
  const [out, setOut] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [grown, setGrown] = useState(0);
  const q = QUESTIONS[qi];

  const start = () => {
    setQi(0);
    setOut([]);
    setRight(false);
    setSaid(null);
    setGrown(0);
    setStage('lesson');
  };

  const tap = (opt: string) => {
    if (right) return;
    if (opt === q.answer) {
      setRight(true);
      setSaid(null);
      return;
    }
    setSaid('差在偏旁，再看看');
    setOut((p) => {
      const next = [...p, opt];
      const spare = q.opts.filter((o) => o !== q.answer && o !== opt && !next.includes(o));
      return [...next, ...spare.slice(0, 2)];
    });
  };

  const next = () => {
    setLeaves((prev) => {
      const at = prev.findIndex((l) => l.state === 'empty');
      if (at < 0) return prev;
      const copy = [...prev];
      copy[at] = { state: 'new', fate: at % 4 === 3 ? 'forget' : 'keep' };
      return copy;
    });
    setGrown((n) => n + 1);
    if (qi + 1 >= QUESTIONS.length) {
      setStage('end');
      return;
    }
    setQi(qi + 1);
    setOut([]);
    setRight(false);
    setSaid(null);
  };

  const sleep = () => {
    setDay((d) => d + 1);
    setSeq((s) => s + 1);
    setLapsed(false);
    setStage('dawn');
  };

  const skip = () => {
    setDay((d) => d + 3);
    setSeq((s) => s + 1);
    setLapsed(true);
    setLeaves((prev) => {
      const copy = [...prev];
      let n = 0;
      for (let i = 0; i < copy.length && n < 2; i++) {
        if (copy[i].state === 'deep') {
          copy[i] = { ...copy[i], state: 'dry' };
          n++;
        }
      }
      return copy;
    });
    setStage('dawn');
  };

  const counts = useMemo(() => {
    const c = { deep: 0, new: 0, dead: 0, dry: 0, empty: 0 };
    for (const l of leaves) c[l.state]++;
    return c;
  }, [leaves]);

  return (
    <div className={`pc pc--${stage}`}>
      <div className="pc__grain" />

      <div className="pc__hud">
        <span>第 {day} 天</span>
        <i />
        <span>{stage === 'dawn' ? '早上 · 花园负责' : stage === 'garden' ? '花园' : '这一趟 · 小土豆负责'}</span>
      </div>

      {(stage === 'dawn' || stage === 'garden') && (
        <>
          <svg className="pc__land" viewBox="0 0 800 500" preserveAspectRatio="none" aria-hidden>
            <path className="pc__sky" d="M0 0h800v250H0z" />
            <path className="pc__sun" d="M640 74a38 38 0 100 76 38 38 0 100-76z" />
            <path
              className="pc__hill-far"
              d="M0 268c62-26 118-40 176-26 40 10 64-14 104-16 52-2 78 22 130 18 58-4 86-28 142-22 54 6 78 26 128 20 44-6 74-18 120-12v270H0z"
            />
            <path
              className="pc__hill"
              d="M0 322c48-22 96-30 146-20 36 8 58 4 92-6 46-14 78 6 124 8 52 2 84-16 132-10 44 6 70 20 114 14 46-6 76-14 112-8 28 4 56 10 80 6v194H0z"
            />
          </svg>
        </>
      )}

      {stage === 'dawn' && (
        <div className="pc-dawn">
          <div className="pc-dawn__plant">
            <Plant leaves={leaves} />
          </div>
          <div className="pc-dawn__lines">
            {script.slice(0, line + 1).map((t, i) => (
              <p key={i} className={i === line ? 'is-now' : ''}>
                {t}
              </p>
            ))}
          </div>
          {line + 1 >= script.length && (
            <button type="button" className="pc-btn pc-btn--primary pc-dawn__go" onClick={() => setStage('garden')}>
              进花园
            </button>
          )}
          <svg className="pc-dawn__snail" viewBox="-40 -30 80 60" aria-hidden>
            <Snail x={-14} y={12} />
          </svg>
        </div>
      )}

      {stage === 'garden' && (
        <div className="pc-garden">
          <svg className="pc-garden__bush" style={{ left: '14%', top: '44%' }} viewBox="0 0 240 240" aria-hidden>
            <Bush variant={1} />
          </svg>
          <svg className="pc-garden__bush" style={{ left: '80%', top: '48%' }} viewBox="0 0 240 240" aria-hidden>
            <Bush variant={0} />
          </svg>
          <svg className="pc-garden__bush" style={{ left: '66%', top: '66%' }} viewBox="0 0 240 240" aria-hidden>
            <Bush variant={2} />
          </svg>

          <button type="button" className="pc-garden__mine" onClick={start}>
            <span className="pc-garden__ring" />
            <Plant leaves={leaves} scale={0.92} />
            <span className="pc-garden__label">口字旁 · 点它去教它</span>
          </button>

          <div className="pc-garden__foot">
            <button type="button" className="pc-btn" onClick={skip}>
              跳过三天
            </button>
            <span>
              深绿 {counts.deep} · 浅绿 {counts.new} · 黄 {counts.dry}
            </span>
          </div>
        </div>
      )}

      {stage === 'lesson' && (
        <div className="pc-lesson">
          <span className="pc-lesson__stem">
            {qi + 1} / {QUESTIONS.length}
          </span>
          {!right && (
            <>
              <p className="pc-lesson__ask">听到的是哪个字？</p>
              <div className="pc-lesson__py">{q.py}</div>
            </>
          )}
          {right && (
            <>
              <p className="pc-lesson__ask">就是这个</p>
              <div className="pc-lesson__big">{q.answer}</div>
              <p className="pc-lesson__read">大声读出来</p>
            </>
          )}
          <div className="pc-lesson__opts">
            {q.opts.map((opt) => {
              const gone = out.includes(opt) && opt !== q.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`pc-tile ${gone ? 'is-out' : ''} ${right && opt === q.answer ? 'is-right' : ''}`}
                  onClick={() => tap(opt)}
                  disabled={gone}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {said && <p className="pc-lesson__said">{said}</p>}
          {right && (
            <button type="button" className="pc-btn pc-btn--primary" onClick={next}>
              {qi + 1 >= QUESTIONS.length ? '做完这趟' : '继续'}
            </button>
          )}
          <div className="pc-lesson__bean">
            <Bean size={100} mood={right ? 'happy' : said ? 'focus' : 'calm'} idle />
          </div>
        </div>
      )}

      {stage === 'end' && (
        <div className="pc-end">
          <div className="pc-end__plant">
            <Plant leaves={leaves} scale={0.62} />
          </div>
          <h2>今天长了 {grown} 片新叶</h2>
          <p>明天它们会变深，或者蔫掉。</p>
          <p className="pc-end__muted">这一趟到这里就清了。账在明天早上结。</p>
          <div className="pc-end__row">
            <button type="button" className="pc-btn pc-btn--primary" onClick={sleep}>
              睡一觉
            </button>
            <button type="button" className="pc-btn" onClick={() => setStage('garden')}>
              再看看花园
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
