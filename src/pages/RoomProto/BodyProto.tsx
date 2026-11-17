/**
 * 原型：小土豆「身体在变」的四种隐喻，`?body=1..4` 切换。
 *
 * 场沿用 C（它会的东西），这一轮只问一件事：**身体怎么变才算在舒展**。
 * 四种都守 Bean 的工艺：不描边、一层径向渐变、一块左上柔光、同一张脸。
 */
import { useEffect, useState } from 'react';
import { POSES, STAGES } from './RoomProto';
import { BODIES, BodyFrame, type Pose } from './body';
import './room-proto.css';
import './body-proto.css';

const THINGS = {
  chars: '口木日月山人手耳目水火土大小上下二三我你他鸟鱼虫米田石'.split(''),
  words: ['口水', '木头', '日子', '山石', '大小', '手心', '耳目', '一个'],
  syl: ['ba', 'ma', 'di', 'hao', 'liu', 'gui'],
  en: ['a ball', 'a car', 'a bear'],
};

function thingsOf(count: number) {
  const buckets = [
    THINGS.chars.map((t) => ({ t, k: '字' })),
    THINGS.words.map((t) => ({ t, k: '词' })),
    THINGS.syl.map((t) => ({ t, k: '音' })),
    THINGS.en.map((t) => ({ t, k: '句' })),
  ];
  const total = buckets.reduce((n, b) => n + b.length, 0);
  const n = Math.min(total, Math.max(0, Math.round(count / 6)));
  const out: { t: string; k: string }[] = [];
  for (let i = 0; out.length < n; i++) {
    for (const bucket of buckets) {
      if (bucket[i] && out.length < n) out.push(bucket[i]);
    }
  }
  return out;
}

function scatter(i: number) {
  const g = (i * 2654435761) % 1000;
  return {
    x: (g % 89) + 4,
    y: ((g * 7) % 74) + 10,
    s: 0.72 + (1 - ((g * 7) % 74) / 100) * 0.5,
    r: ((g % 13) - 6) * 0.9,
  };
}

export function BodyProto() {
  const [body, setBody] = useState(() => {
    const at = new URLSearchParams(window.location.search).get('body');
    return BODIES.find((x) => x.key === at)?.key ?? '1';
  });
  const [stage, setStage] = useState(4);
  const [pose, setPose] = useState<Pose>('good');
  const [count, setCount] = useState(214);

  const at = BODIES.findIndex((x) => x.key === body);

  const go = (step: number) => {
    const next = BODIES[(at + step + BODIES.length) % BODIES.length].key;
    setBody(next);
    const url = new URL(window.location.href);
    url.searchParams.set('body', next);
    window.history.replaceState(null, '', url);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = document.activeElement;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return;
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const things = thingsOf(count);

  return (
    <div className="proto">
      <div className="proto__bar">
        <div className="proto__group">
          <em>阶段</em>
          {STAGES.map((s, i) => (
            <button key={s.key} type="button" className={stage === i ? 'is-on' : ''} onClick={() => setStage(i)}>
              {s.name}
            </button>
          ))}
        </div>
        <div className="proto__group">
          <em>姿态</em>
          {POSES.map((p) => (
            <button
              key={p.key}
              type="button"
              className={pose === p.key ? 'is-on' : ''}
              onClick={() => setPose(p.key as Pose)}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="proto__group">
          <em>它会 · {count}</em>
          <input type="range" min={0} max={360} step={10} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </div>
      </div>

      <div className="proto__stage">
        <div className="vC">
          <div className="vC__field">
            {things.map((t, i) => {
              const p = scatter(i);
              return (
                <span
                  key={`${t.t}-${i}`}
                  className="vC__thing"
                  data-k={t.k}
                  style={{ left: `${p.x}%`, top: `${p.y}%`, fontSize: `${p.s}rem`, transform: `rotate(${p.r}deg)` }}
                >
                  {t.t}
                </span>
              );
            })}
          </div>
          <p className="vC__count">
            我会 <b>{count}</b> 个
            <em>{STAGES[stage].name}</em>
          </p>
          <div className="bdWrap">
            <BodyFrame body={body} stage={stage} pose={pose} />
          </div>
        </div>
      </div>

      <div className="proto__switch">
        <button type="button" onClick={() => go(-1)} aria-label="上一种">
          ←
        </button>
        <span>
          {BODIES[at].key} · {BODIES[at].name}
        </span>
        <button type="button" onClick={() => go(1)} aria-label="下一种">
          →
        </button>
      </div>
    </div>
  );
}
