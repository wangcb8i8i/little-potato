/**
 * 原型：小土豆的房间。四版「积累 + 回退」的呈现方式，`?room=A|B|C|D` 切换。
 *
 * 要回答的问题：积累和回退，应该以什么形状被孩子看见？
 *   A 一盆     —— 除了它什么都没有，全画面沉浸，信息只在点它时浮出
 *   B 房间     —— 空间叙事，成长史挂墙上，本子摊桌上
 *   C 它会的东西 —— 没有房间，整屏是它会的字词句堆成的场
 *   D 一天     —— 房间加时间：窗外的天、门口的灯
 *
 * 只在开发期存在，不是给孩子用的入口。假数据在下面写死，方便翻状态。
 */
import { useEffect, useMemo, useState } from 'react';
import { Bean } from '@/components/Bean';
import './room-proto.css';

type StageKey = 'seed' | 'sprout' | 'leaf' | 'stem' | 'flower' | 'fruit';
type PoseKey = 'good' | 'buffer' | 'wilt' | 'shed' | 'bare';

export const STAGES: { key: StageKey; name: string; at: number }[] = [
  { key: 'seed', name: '一颗土豆', at: 0 },
  { key: 'sprout', name: '冒芽', at: 20 },
  { key: 'leaf', name: '长叶', at: 60 },
  { key: 'stem', name: '抽条', at: 120 },
  { key: 'flower', name: '开花', at: 200 },
  { key: 'fruit', name: '结果', at: 320 },
];

export const POSES: { key: PoseKey; name: string }[] = [
  { key: 'good', name: '精神' },
  { key: 'buffer', name: '缓冲带' },
  { key: 'wilt', name: '打蔫' },
  { key: 'shed', name: '落叶' },
  { key: 'bare', name: '光秃' },
];

/** 假装它教过的东西：字 / 词 / 音节 / 句 */
const THINGS = {
  chars: '口木日月山人手耳目水火土大小上下二三我你他鸟鱼虫米米田石'.split(''),
  words: ['口水', '木头', '日子', '山石', '大小', '手心', '耳目', '一个'],
  syl: ['ba', 'ma', 'di', 'hao', 'liu', 'gui'],
  en: ['a ball', 'a car', 'a bear'],
};

const STAGE_INDEX = (key: StageKey) => STAGES.findIndex((s) => s.key === key);
const moodOf = (pose: PoseKey) => (pose === 'good' || pose === 'buffer' ? 'calm' : 'droop');

/** 长在它身上的东西：茎、叶、花。姿态不同，歪的幅度不同 */
function Growth({ stage, pose }: { stage: StageKey; pose: PoseKey }) {
  const i = STAGE_INDEX(stage);
  const droop = pose === 'wilt' ? 7 : pose === 'shed' ? 11 : pose === 'buffer' ? 2.5 : 0;
  const hue = pose === 'buffer' ? '#c9b46a' : '#77bb77';
  const hue2 = pose === 'buffer' ? '#d8c67f' : '#9dd894';

  if (i <= 1) return null;

  const leaf = (x: number, y: number, flip: number) => (
    <g key={`${x}-${y}`} transform={`rotate(${droop * (flip ? -1 : 1)} ${x} ${y})`}>
      <path
        d={flip ? `M${x} ${y}c9-3 16-11 17-20-9 2-15 10-17 20Z` : `M${x} ${y}c-9-3-16-11-17-20 9 2 15 10 17 20Z`}
        fill={flip ? hue2 : hue}
      />
    </g>
  );

  return (
    <svg className="gb__up" viewBox="0 0 120 110" aria-hidden>
      <g transform={`rotate(${droop} 60 110)`}>
        <path
          d={i >= 3 ? 'M60 110C59 84 57 58 54 30' : 'M60 110C59 92 58 78 56 62'}
          stroke={hue}
          strokeWidth="4.6"
          strokeLinecap="round"
          fill="none"
        />
        {i >= 2 && leaf(57, 78, 0)}
        {i >= 2 && leaf(58, 66, 1)}
        {i >= 4 && leaf(56, 48, 0)}
        {i >= 4 && leaf(55, 38, 1)}
        {i >= 4 && (
          <g transform="translate(54 26)">
            {[0, 72, 144, 216, 288].map((a) => (
              <ellipse key={a} cx="0" cy="-9" rx="6.4" ry="8.4" fill="#f6a5c0" transform={`rotate(${a})`} />
            ))}
            <circle r="4.6" fill="#ffe08a" />
          </g>
        )}
      </g>
    </svg>
  );
}

/** 土面以下的：结出来的小土豆，和落下来的叶子 */
function Below({ stage, pose }: { stage: StageKey; pose: PoseKey }) {
  const fruit = STAGE_INDEX(stage) >= 5;
  const falling = pose === 'shed';
  return (
    <svg className="gb__down" viewBox="0 0 120 54" aria-hidden>
      {fruit && (
        <g>
          <ellipse cx="46" cy="14" rx="11" ry="8" fill="#e3b06a" />
          <ellipse cx="68" cy="10" rx="9.4" ry="7" fill="#dba25a" />
          <ellipse cx="58" cy="20" rx="7.4" ry="5.6" fill="#f2c47c" />
        </g>
      )}
      {falling && (
        <g className="gb__fall">
          <path d="M28 4c-7-2-12-8-13-15 7 1 11 7 13 15Z" fill="#c9b46a" />
        </g>
      )}
    </svg>
  );
}

function GrowingBean({ stage, pose, size = 160 }: { stage: StageKey; pose: PoseKey; size?: number }) {
  const hideLeaf = stage === 'seed' || pose === 'bare';
  return (
    <div
      className={`gb ${hideLeaf ? 'gb--seed' : ''} gb--${pose}`}
      style={{ width: size, height: (size / 120) * 130 }}
    >
      <Growth stage={stage} pose={pose} />
      <Bean size={size} mood={moodOf(pose) as 'calm' | 'droop'} idle />
      <Below stage={stage} pose={pose} />
    </div>
  );
}

/** 它会的东西，按 count 决定放出多少 —— 假数据，只为了看密度。
 *  四类交错取：按顺序切片的话字会把词、音、句挤掉，看不到「种类在变多」 */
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

/** 固定种子散开：每次刷新位置一样，翻版本时才好比 */
function scatter(i: number) {
  const g = (i * 2654435761) % 1000;
  const x = (g % 89) + 4;
  const y = ((g * 7) % 74) + 10;
  const near = 1 - y / 100;
  return { x, y, s: 0.72 + near * 0.5, r: ((g % 13) - 6) * 0.9 };
}

type Props = { stage: StageKey; pose: PoseKey; count: number; said: string; reached: string[] };

function VariantA({ stage, pose, count, said }: Props) {
  const [peek, setPeek] = useState(false);
  const things = thingsOf(count);
  return (
    <div className="vA">
      {peek && (
        <div className="vA__peek" onClick={() => setPeek(false)}>
          {things.map((t, i) => (
            <span key={i} className="vA__chip" data-k={t.k}>
              {t.t}
            </span>
          ))}
        </div>
      )}
      <div className="vA__sky" />
      <div className="vA__hill vA__hill--a" />
      <div className="vA__hill vA__hill--b" />
      <div className="vA__pot">
        <div className="vA__bean">
          <GrowingBean stage={stage} pose={pose} size={200} />
        </div>
        <div className="vA__soil" />
      </div>
      <p className="vA__stage">{STAGES[STAGE_INDEX(stage)].name}</p>
      <p className="vA__said">{said}</p>
      <button type="button" className="vA__peekBtn" onClick={() => setPeek(true)}>
        它会的东西
      </button>
    </div>
  );
}

function VariantB({ stage, pose, count, said, reached }: Props) {
  const cur = STAGE_INDEX(stage);
  return (
    <div className="vB">
      <div className="vB__wall" />
      <div className="vB__window">
        <div className="vB__skyIn" />
        <div className="vB__cloud" />
      </div>
      <div className="vB__frames">
        {reached.map((name, i) => (
          <div key={name} className={`vB__frame ${i === reached.length - 1 ? 'is-last' : ''}`}>
            <span>{name}</span>
          </div>
        ))}
      </div>
      <div className="vB__note">
        <i>它说</i>
        {said}
      </div>
      <div className="vB__floor" />
      <div className="vB__desk">
        <div className="vB__book">
          <span>口水</span>
          <span>木头</span>
          <span>日子</span>
        </div>
      </div>
      <div className="vB__pot">
        <div className="vB__bean">
          <GrowingBean stage={stage} pose={pose} size={168} />
        </div>
        <div className="vB__soil" />
      </div>
      <p className="vB__count">
        它会 <b>{count}</b> 个东西
        <em>{STAGES[cur].name}</em>
      </p>
    </div>
  );
}

function VariantC({ stage, pose, count }: Props) {
  const things = thingsOf(count);
  return (
    <div className="vC">
      <div className="vC__field">
        {things.map((t, i) => {
          const p = scatter(i);
          return (
            <span
              key={`${t.t}-${i}`}
              className="vC__thing"
              data-k={t.k}
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                fontSize: `${p.s}rem`,
                transform: `rotate(${p.r}deg)`,
              }}
            >
              {t.t}
            </span>
          );
        })}
      </div>
      <div className="vC__bean">
        <GrowingBean stage={stage} pose={pose} size={150} />
      </div>
      <p className="vC__count">
        我会 <b>{count}</b> 个
      </p>
    </div>
  );
}

function VariantD({ stage, pose, count, said }: Props) {
  const lit = pose === 'good' || pose === 'buffer';
  return (
    <div className="vD">
      <div className={`vD__sky ${lit ? 'is-day' : 'is-dusk'}`}>
        <div className="vD__orb" />
        <div className="vD__cloud vD__cloud--a" />
        <div className="vD__cloud vD__cloud--b" />
      </div>
      <div className="vD__room">
        <div className="vD__floor" />
        <div className="vD__lamp" data-lit={lit ? 'true' : undefined}>
          <i className="vD__glow" />
          <i className="vD__bulb" />
        </div>
        <div className="vD__note">{said}</div>
        <div className="vD__pot">
          <div className="vD__bean">
            <GrowingBean stage={stage} pose={pose} size={164} />
          </div>
          <div className="vD__soil" />
        </div>
      </div>
      <p className="vD__count">{count} 个</p>
    </div>
  );
}

const VARIANTS = [
  { key: 'A', name: '一盆', C: VariantA },
  { key: 'B', name: '房间', C: VariantB },
  { key: 'C', name: '它会的东西', C: VariantC },
  { key: 'D', name: '一天', C: VariantD },
] as const;

function readParam(key: string) {
  return new URLSearchParams(window.location.search).get(key);
}

export function RoomProto() {
  const [v, setV] = useState(() => {
    const at = readParam('room');
    return VARIANTS.find((x) => x.key === at)?.key ?? 'A';
  });
  const [stage, setStage] = useState<StageKey>('flower');
  const [pose, setPose] = useState<PoseKey>('good');
  const [count, setCount] = useState(214);

  const at = VARIANTS.findIndex((x) => x.key === v);
  const Cur = VARIANTS[at].C;

  const go = (step: number) => {
    const next = VARIANTS[(at + step + VARIANTS.length) % VARIANTS.length].key;
    setV(next);
    const url = new URL(window.location.href);
    url.searchParams.set('room', next);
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

  /** 曾经到过的阶段：到当前为止 + 一个已经掉下去的，用来看「墙上还挂着」 */
  const reached = useMemo(() => {
    const cur = STAGE_INDEX(stage);
    const list = STAGES.slice(1, Math.max(2, cur + 1)).map((s) => s.name);
    if (pose === 'wilt' || pose === 'shed' || pose === 'bare') list.push(STAGES[Math.min(5, cur + 1)].name);
    return list;
  }, [stage, pose]);

  const said =
    pose === 'buffer'
      ? '我好像有点想不起来「木」了，你能教教我吗'
      : pose === 'wilt'
          ? '我有点想不起来「木」了，你能教教我吗'
          : pose === 'shed'
            ? '……我还在土里等你'
            : pose === 'bare'
              ? '我还在'
              : '今天你教会了我「口水」和「木头」';

  return (
    <div className="proto">
      <div className="proto__bar">
        <div className="proto__group">
          <em>阶段</em>
          {STAGES.map((s) => (
            <button
              key={s.key}
              type="button"
              className={stage === s.key ? 'is-on' : ''}
              onClick={() => setStage(s.key)}
            >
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
              onClick={() => setPose(p.key)}
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="proto__group">
          <em>它会 · {count}</em>
          <input
            type="range"
            min={0}
            max={360}
            step={10}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="proto__stage">
        <Cur stage={stage} pose={pose} count={count} said={said} reached={reached} />
      </div>

      <div className="proto__switch">
        <button type="button" onClick={() => go(-1)} aria-label="上一个">
          ←
        </button>
        <span>
          {VARIANTS[at].key} · {VARIANTS[at].name}
        </span>
        <button type="button" onClick={() => go(1)} aria-label="下一个">
          →
        </button>
      </div>
    </div>
  );
}
