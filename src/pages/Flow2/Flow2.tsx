/**
 * B 路径的一版：真资产（PNG）+ 状态机 + 次级运动。`?flow2`
 *
 * 和 `?flow` 的差别不在布局，在"东西是怎么来的"：
 *  - 图是画出来的位图（tools/paint-garden.mjs），不是代码里现拼的矢量
 *  - 叶子是一个状态机：empty → new → deep → dry → dead，每个状态换一张图，交叉淡入
 *  - 每片叶子有自己的相位（--i）和摆动（--sway），所以整丛不是同一个动作的复印件
 */
import { useEffect, useMemo, useState } from 'react';
import { Bean } from '@/components/Bean';
import './flow2.css';

type LeafState = 'empty' | 'new' | 'deep' | 'dry' | 'dead';

type Leaf = {
  state: LeafState;
  /** 明天再来时会是哪种结局（演示用，真实实现里由隔天再考决定） */
  fate: 'keep' | 'forget';
};

/**
 * 12 个叶位：`t` 是沿茎的位置（0 根 1 梢），`side` 左右，`rot` 朝向。
 * 位置要**跟着茎长算**，不能写死像素——否则叶子一多，茎不够长，叶就浮在空中。
 */
const SLOTS: [number, number, number][] = [
  [0.10, -1, -54],
  [0.18, 1, 52],
  [0.26, -1, -66],
  [0.34, 1, 62],
  [0.42, -1, -46],
  [0.50, 1, 48],
  [0.30, -1, -80],
  [0.38, 1, 78],
  [0.58, -1, -30],
  [0.66, 1, 32],
  [0.74, -1, -16],
  [0.22, 1, 14],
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

/** 一片叶子：四个状态各一张图，叠着放，切换只改透明度——这就是美术管线里的状态帧 */
function LeafSprite({ index, state, stemH }: { index: number; state: LeafState; stemH: number }) {
  const [t, side, rot] = SLOTS[index];
  const y = 94 - t * stemH;
  const x = side * (8.5 + (index % 3) * 1.6);
  return (
    <div
      className="lf"
      data-state={state}
      style={{
        left: `${50 + x}%`,
        top: `${y}%`,
        ['--rot' as string]: `${rot}deg`,
        ['--i' as string]: `${index}`,
      }}
    >
      <div className="lf__sway">
        {(['new', 'deep', 'dry', 'dead'] as const).map((k) => (
          <img key={k} className="lf__frame" data-k={k} src={`/garden/leaf-${k}.png`} alt="" draggable={false} />
        ))}
      </div>
    </div>
  );
}

function Plant({ leaves }: { leaves: Leaf[] }) {
  // 茎随叶子长高：3 片时是棵苗，12 片时才是丛
  const grown = leaves.filter((l) => l.state !== 'empty' && l.state !== 'dead').length;
  const stemH = 24 + (grown / Math.max(1, leaves.length)) * 52;
  return (
    <div className="plant">
      <img
        className="plant__stem"
        src="/garden/stem.png"
        alt=""
        draggable={false}
        style={{ height: `${stemH}%`, bottom: `${100 - 94}%` }}
      />
      {leaves.map((l, i) => (
        <LeafSprite key={i} index={i} state={l.state} stemH={stemH} />
      ))}
    </div>
  );
}

export function Flow2() {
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
    const id = window.setInterval(() => {
      setLine((n) => (n + 1 >= script.length ? n : n + 1));
    }, 1400);
    return () => window.clearInterval(id);
  }, [stage, seq, script.length]);

  /** 早上的结算：一片一片地变，不是一次全变——逐片错开才是"在长" */
  useEffect(() => {
    if (stage !== 'dawn') return;
    const ids = leaves.map((l, i) =>
      l.state === 'new'
        ? window.setTimeout(
            () =>
              setLeaves((prev) =>
                prev.map((p, j) =>
                  j === i && p.state === 'new' ? { ...p, state: p.fate === 'keep' ? 'deep' : 'dead' } : p,
                ),
              ),
            900 + i * 130,
          )
        : 0,
    );
    return () => ids.forEach((id) => id && window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, seq]);

  /* 做题 */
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
    <div className={`fl2 fl2--${stage}`}>
      <div className="fl2__hud">
        <span>第 {day} 天</span>
        <i />
        <span>{stage === 'dawn' ? '早上 · 花园负责' : stage === 'garden' ? '花园' : '这一趟 · 小土豆负责'}</span>
      </div>

      {stage === 'dawn' && (
        <div className="dawn2">
          <div className="dawn2__paper" />
          <div className="dawn2__hill" />
          <div className="dawn2__plant">
            <Plant leaves={leaves} />
          </div>
          <div className="dawn2__lines">
            {script.slice(0, line + 1).map((t, i) => (
              <p key={i} className={i === line ? 'is-now' : ''}>
                {t}
              </p>
            ))}
          </div>
          {line + 1 >= script.length && (
            <button type="button" className="f2btn f2btn--primary dawn2__go" onClick={() => setStage('garden')}>
              进花园
            </button>
          )}
        </div>
      )}

      {stage === 'garden' && (
        <div className="garden2">
          <div className="garden2__paper" />
          <div className="garden2__hill" />
          <img className="garden2__shrub" style={{ left: '20%', top: '58%' }} src="/garden/shrub-b.png" alt="" />
          <img className="garden2__shrub" style={{ left: '81%', top: '63%' }} src="/garden/shrub-a.png" alt="" />
          <img className="garden2__shrub" style={{ left: '70%', top: '82%', width: 150 }} src="/garden/shrub-dry.png" alt="" />
          <button type="button" className="garden2__mine" onClick={start}>
            <span className="garden2__ring" />
            <Plant leaves={leaves} />
            <span className="garden2__label">口字旁 · 点它去教它</span>
          </button>
          <div className="garden2__foot">
            <button type="button" className="f2btn" onClick={skip}>
              跳过三天
            </button>
            <span>
              深绿 {counts.deep} · 浅绿 {counts.new} · 黄 {counts.dry}
            </span>
          </div>
        </div>
      )}

      {stage === 'lesson' && (
        <div className="lesson2">
          <div className="lesson2__paper" />
          <span className="lesson2__stem">
            {qi + 1} / {QUESTIONS.length}
          </span>
          {!right && (
            <>
              <p className="lesson2__ask">听到的是哪个字？</p>
              <div className="lesson2__py">{q.py}</div>
            </>
          )}
          {right && (
            <>
              <p className="lesson2__ask">就是这个</p>
              <div className="lesson2__big">{q.answer}</div>
              <p className="lesson2__read">大声读出来</p>
            </>
          )}
          <div className="lesson2__opts">
            {q.opts.map((opt) => {
              const gone = out.includes(opt) && opt !== q.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`tile2 ${gone ? 'is-out' : ''} ${right && opt === q.answer ? 'is-right' : ''}`}
                  onClick={() => tap(opt)}
                  disabled={gone}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {said && <p className="lesson2__said">{said}</p>}
          {right && (
            <button type="button" className="f2btn f2btn--primary" onClick={next}>
              {qi + 1 >= QUESTIONS.length ? '做完这趟' : '继续'}
            </button>
          )}
          <div className="lesson2__bean">
            <Bean size={104} mood={right ? 'happy' : said ? 'focus' : 'calm'} idle />
          </div>
        </div>
      )}

      {stage === 'end' && (
        <div className="end2">
          <div className="end2__paper" />
          <div className="end2__plant">
            <Plant leaves={leaves} />
          </div>
          <h2>今天长了 {grown} 片新叶</h2>
          <p>明天它们会变深，或者蔫掉。</p>
          <p className="end2__muted">这一趟到这里就清了。账在明天早上结。</p>
          <div className="end2__row">
            <button type="button" className="f2btn f2btn--primary" onClick={sleep}>
              睡一觉
            </button>
            <button type="button" className="f2btn" onClick={() => setStage('garden')}>
              再看看花园
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
