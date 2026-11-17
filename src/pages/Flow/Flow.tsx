/**
 * 原型：一版的完整闭环，`?flow`。四个屏幕轮流走，用来感受两个时钟的分工。
 *
 *   早上（dawn）  花园结算，唯一的演出
 *   花园（garden）可点，选一株
 *   做题（lesson）只有小土豆说话
 *   收尾（end）   清空，不留账
 *
 * 这一版只用真实机制、假数据：一片叶子 = 口字旁那一组里的一个字。
 */
import { useEffect, useMemo, useState } from 'react';
import { Bean } from '@/components/Bean';
import { Gradients, PlantShape } from '@/pages/GardenProto/GardenProto';
import '@/pages/GardenProto/garden-proto.css';
import './flow.css';

type Tint = 'empty' | 'new' | 'deep' | 'dead' | 'dry';

type Leaf = { tint: Tint; fate: 'keep' | 'forget' };

/** 12 片叶子的位置：围绕一丛，按序长出来 */
const SLOTS: [number, number, number][] = [
  [-7, -20, -54],
  [8, -24, 52],
  [-10, -32, -64],
  [10, -36, 60],
  [-6, -42, -42],
  [7, -46, 44],
  [-13, -28, -80],
  [13, -30, 78],
  [-4, -50, -22],
  [5, -53, 24],
  [-2, -46, -10],
  [2, -26, 14],
];

const FIRST: Leaf[] = Array.from({ length: 12 }, (_, i) => ({
  tint: i < 3 ? 'deep' : 'empty',
  fate: (i * 7) % 5 === 0 ? 'forget' : 'keep',
}));

const QUESTIONS = [
  { py: 'kǒu', answer: '口', opts: ['口', '日', '木', '山'] },
  { py: 'mù', answer: '木', opts: ['木', '本', '水', '火'] },
  { py: 'rì', answer: '日', opts: ['日', '目', '白', '田'] },
  { py: 'shǒu', answer: '手', opts: ['手', '毛', '耳', '目'] },
  { py: 'shān', answer: '山', opts: ['山', '出', '土', '士'] },
];

const TINT_FILL: Record<Tint, string> = {
  empty: 'none',
  new: 'url(#g-leaf-new)',
  deep: 'url(#g-leaf)',
  dead: 'none',
  dry: 'url(#g-leaf-dry)',
};

function ExtraGradients() {
  return (
    <svg className="gd__defs" aria-hidden>
      <defs>
        <radialGradient id="g-leaf-new" cx="32%" cy="24%" r="82%">
          <stop offset="0" stopColor="#e6f6d6" />
          <stop offset="55%" stopColor="#c9e8b5" />
          <stop offset="100%" stopColor="#a8d398" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** 聚焦的那一株：每片叶子可单独上色，这样才看得见「哪片变深、哪片蔫了」 */
function FocusPlant({ leaves }: { leaves: Leaf[] }) {
  return (
    <svg className="fp" viewBox="-34 -64 68 80" aria-hidden>
      <ellipse cx="0" cy="9" rx="14" ry="3" fill="#6c9a54" opacity="0.14" />
      <path d="M0 9C-2 -6 -1 -32 0 -56" stroke="#5f9e5c" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      {SLOTS.map(([x, y, a], i) => {
        const leaf = leaves[i];
        if (!leaf || leaf.tint === 'empty' || leaf.tint === 'dead') return null;
        return (
          <path
            key={i}
            className={`fp__leaf fp__leaf--${leaf.tint}`}
            style={{ animationDelay: `${i * 90}ms` }}
            d="M0 0C-8 -5 -10 -14 0 -24C10 -14 8 -5 0 0Z"
            transform={`translate(${x} ${y}) rotate(${a})`}
            fill={TINT_FILL[leaf.tint]}
          />
        );
      })}
      {SLOTS.map(([x], i) =>
        leaves[i]?.tint === 'dead' ? (
          <ellipse key={`d${i}`} cx={x * 1.1} cy={2} rx="3.4" ry="1.3" fill="#c9bd7d" opacity="0.55" />
        ) : null,
      )}
    </svg>
  );
}

const DAWN_LINES = {
  first: ['一只蜗牛爬过来 —— 你连着来了 7 天', '花园里已经有三片叶子是深绿的了', '今天可以去教它新的东西'],
  back: ['你来了', '昨晚长的叶子，现在知道哪几片是真的了', '记得的变深，忘了的蔫掉'],
  lapse: ['三天没来', '有几片叶尖黄了 —— 它们想你了', '花园还在，兽也还在'],
};

export function Flow() {
  const [seq, setSeq] = useState(0);
  const [stage, setStage] = useState<'dawn' | 'garden' | 'lesson' | 'end'>('dawn');
  const [day, setDay] = useState(1);
  const [leaves, setLeaves] = useState<Leaf[]>(FIRST);
  const [line, setLine] = useState(0);
  const [lapsed, setLapsed] = useState(false);

  /** 早上的演出：一条一条浮出，然后允许点「进花园」 */
  const script = day === 1 ? DAWN_LINES.first : lapsed ? DAWN_LINES.lapse : DAWN_LINES.back;
  useEffect(() => {
    if (stage !== 'dawn') return;
    setLine(0);
    const id = window.setInterval(() => {
      setLine((n) => {
        if (n + 1 >= script.length) {
          window.clearInterval(id);
          return n;
        }
        return n + 1;
      });
    }, 1400);
    return () => window.clearInterval(id);
  }, [stage, script.length, seq]);

  /** 早上的结账：浅叶变深或蔫掉。落在演出的第 3 句上，孩子看得见它发生 */
  useEffect(() => {
    if (stage !== 'dawn') return;
    const id = window.setTimeout(() => {
      setLeaves((prev) => prev.map((l) => (l.tint === 'new' ? { ...l, tint: l.fate === 'keep' ? 'deep' : 'dead' } : l)));
    }, 2300);
    return () => window.clearTimeout(id);
  }, [stage, seq]);

  const enterGarden = () => {
    setLine(0);
    setStage('garden');
  };

  /* ---------------- 做题 ---------------- */

  const [qi, setQi] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [right, setRight] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [grown, setGrown] = useState(0);

  const q = QUESTIONS[qi];

  const startLesson = () => {
    setQi(0);
    setPicked([]);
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
    setPicked((p) => {
      const next = [...p, opt];
      // 第一击之后划掉两个他没碰过的候选
      const spare = q.opts.filter((o) => o !== q.answer && o !== opt && !next.includes(o));
      return [...next, ...spare.slice(0, 2)];
    });
  };

  const next = () => {
    // 答对才长叶；这一版固定前 4 题答对就长
    setLeaves((prev) => {
      const at = prev.findIndex((l) => l.tint === 'empty');
      if (at < 0) return prev;
      const copy = [...prev];
      copy[at] = { tint: 'new', fate: at % 4 === 3 ? 'forget' : 'keep' };
      return copy;
    });
    setGrown((n) => n + 1);
    if (qi + 1 >= QUESTIONS.length) {
      setStage('end');
      return;
    }
    setQi(qi + 1);
    setPicked([]);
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
      // 三天没来：两片已深的叶尖发黄
      let n = 0;
      for (let i = 0; i < copy.length && n < 2; i++) {
        if (copy[i].tint === 'deep') {
          copy[i] = { ...copy[i], tint: 'dry' };
          n++;
        }
      }
      return copy;
    });
    setStage('dawn');
  };

  const counts = useMemo(() => {
    const c = { deep: 0, new: 0, dead: 0, dry: 0, empty: 0 };
    for (const l of leaves) c[l.tint]++;
    return c;
  }, [leaves]);

  const others = [
    { bank: 'char' as const, p: 0.8, dry: false, x: 22, y: 62, v: 1 },
    { bank: 'char' as const, p: 0.55, dry: false, x: 78, y: 58, v: 2 },
    { bank: 'pinyin' as const, p: 0.6, dry: true, x: 14, y: 80, v: 0 },
    { bank: 'en' as const, p: 0.7, dry: false, x: 86, y: 78, v: 0 },
    { bank: 'math' as const, p: 0.5, dry: false, x: 50, y: 84, v: 0 },
  ];

  return (
    <div className={`flow flow--${stage}`}>
      <Gradients />
      <ExtraGradients />

      <div className="flow__hud">
        <span>第 {day} 天</span>
        <span className="dot" />
        <span>
          {stage === 'dawn' ? '早上 · 花园负责' : stage === 'lesson' || stage === 'end' ? '这一趟 · 小土豆负责' : '花园'}
        </span>
      </div>

      {stage === 'dawn' && (
        <div className="dawn">
          <div className="dawn__sky" />
          <div className="dawn__ground" />
          <div className="dawn__plant">
            <FocusPlant leaves={leaves} />
          </div>
          <div className="dawn__lines">
            {script.slice(0, line + 1).map((t, i) => (
              <p key={i} className={i === line ? 'is-now' : ''}>
                {t}
              </p>
            ))}
          </div>
          {line + 1 >= script.length && (
            <button type="button" className="btn btn--primary dawn__go" onClick={enterGarden}>
              进花园
            </button>
          )}
        </div>
      )}

      {stage === 'garden' && (
        <div className="garden">
          <div className="gd__sky" />
          <div className="gd__far" />
          <div className="gd__mid" />
          <div className="gd__near" />
          {others.map((o, i) => (
            <div
              key={i}
              className="garden__other"
              style={{ left: `${o.x}%`, top: `${o.y}%`, transform: `translate(-50%,-100%) scale(${0.6 + (o.y / 100) * 0.8})` }}
            >
              <svg viewBox="0 0 60 80">
                <PlantShape bank={o.bank} p={o.p} dry={o.dry} v={o.v} />
              </svg>
            </div>
          ))}
          <button type="button" className="garden__mine" onClick={startLesson}>
            <span className="garden__ring" />
            <FocusPlant leaves={leaves} />
            <span className="garden__label">口字旁 · 点它去教它</span>
          </button>
          <div className="garden__foot">
            <button type="button" className="btn" onClick={skip}>
              跳过三天
            </button>
            <span>
              深绿 {counts.deep} · 浅绿 {counts.new} · 黄 {counts.dry}
            </span>
          </div>
        </div>
      )}

      {stage === 'lesson' && (
        <div className="lesson">
          <div className="lesson__stem">
            <span>
              {qi + 1} / {QUESTIONS.length}
            </span>
          </div>
          {!right && (
            <>
              <p className="lesson__ask">听到的是哪个字？</p>
              <div className="lesson__py">{q.py}</div>
            </>
          )}
          {right && (
            <>
              <p className="lesson__ask">就是这个</p>
              <div className="lesson__big">{q.answer}</div>
              <p className="lesson__read">大声读出来</p>
            </>
          )}

          <div className="lesson__opts">
            {q.opts.map((opt) => {
              const out = picked.includes(opt) && opt !== q.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`tile ${out ? 'is-out' : ''} ${right && opt === q.answer ? 'is-right' : ''}`}
                  onClick={() => tap(opt)}
                  disabled={out}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {said && <p className="lesson__said">{said}</p>}

          {right && (
            <button type="button" className="btn btn--primary lesson__next" onClick={next}>
              {qi + 1 >= QUESTIONS.length ? '做完这趟' : '继续'}
            </button>
          )}

          <div className="lesson__bean">
            <Bean size={104} mood={right ? 'happy' : said ? 'focus' : 'calm'} idle />
          </div>
        </div>
      )}

      {stage === 'end' && (
        <div className="end">
          <div className="end__plant">
            <FocusPlant leaves={leaves} />
          </div>
          <h2>今天长了 {grown} 片新叶</h2>
          <p>明天它们会变深，或者蔫掉。</p>
          <p className="end__muted">这一趟到这里就清了。账在明天早上结。</p>
          <div className="end__row">
            <button type="button" className="btn btn--primary" onClick={sleep}>
              睡一觉
            </button>
            <button type="button" className="btn" onClick={() => setStage('garden')}>
              再看看花园
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
