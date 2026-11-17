/**
 * 原型：小土豆「身体在变」的四种隐喻。只在 `?body=N` 下用。
 *
 * 上一版（一株植物长在它头上）作废：那是把"积累"画成外挂件，画风也和 Bean 断层。
 * 这一版守 Bean 的工艺：**不描边，体积只有一层径向渐变 + 一块左上柔光**。
 * 脸沿用 Bean 的眼睛与嘴（同一套坐标，只做缩放），所以它是同一只生物。
 *
 * 四种隐喻回答的是同一个问题：身体怎么变才算"在舒展"？
 *   1 撑开 —— 同一个轮廓被撑大、拉长、起起伏伏。只用形状说话
 *   2 绽开 —— 身体由几层构成，阶段 = 翻开几层（层往外翻）
 *   3 分身 —— 它身边长出小土豆，一簇铺开
 *   4 绒毛 —— 边缘从光滑长出柔软的绒，身体变蓬松
 */
import { useId } from 'react';

export type Pose = 'good' | 'buffer' | 'wilt' | 'shed' | 'bare';

type P = { stage: number; pose: Pose };

const DARK = '#4a3f33';

/** Bean 的原色：体积全靠这三档 */
const BODY = { light: '#fce2b0', mid: '#f2c47c', deep: '#dba25a' };

/** 采样一圈点，用「控制点走过去、终点落中点」的方式抹平——比手写贝塞尔稳，改参数就有新形状 */
function smooth(pts: [number, number][]): string {
  let d = `M${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`;
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    const mx = (cur[0] + next[0]) / 2;
    const my = (cur[1] + next[1]) / 2;
    d += `Q${next[0].toFixed(2)} ${next[1].toFixed(2)} ${mx.toFixed(2)} ${my.toFixed(2)}`;
  }
  return `${d}Z`;
}

/** 一块土豆的轮廓。`wob` 让它不对称一点——绝对对称会像气球，不像长出来的东西 */
function potato(cx: number, cy: number, rx: number, ry: number, wob = 0, lobes = 3, n = 56): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const w = 1 + wob * Math.cos(a * lobes + 0.6) + wob * 0.5 * Math.cos(a * (lobes + 1) - 1.1);
    pts.push([cx + Math.cos(a) * rx * w, cy + Math.sin(a) * ry * w]);
  }
  return smooth(pts);
}

/** 脸：眼睛与嘴沿用 Bean 的几何，只是围绕原点缩放 */
function Face({ s = 1, droop = false }: { s?: number; droop?: boolean }) {
  return (
    <g transform={`scale(${s})`} fill={DARK}>
      <ellipse cx="-12" cy="0" rx="5.2" ry="5.8" />
      <ellipse cx="12" cy="0" rx="5.2" ry="5.8" />
      <path
        d={
          droop
            ? 'M-6.5 18.5c2.2-2.6 4.2-3.6 6.5-3.6s4.3 1 6.5 3.6'
            : 'M-6.5 13.4c2.2 3 4.4 4.2 6.5 4.2s4.3-1.2 6.5-4.2'
        }
        fill="none"
        stroke={DARK}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  );
}

/** 一块完整的身体：轮廓 + 渐变 + 柔光 + 反光 + 脸。所有隐喻都从这里出 */
function BeanBody({
  d,
  uid,
  cx = 60,
  faceY,
  faceScale,
  droop,
  opacity = 1,
  breathe = true,
}: {
  d: string;
  uid: string;
  /** 脸跟着身体走：分身的每只小土豆有自己的横坐标 */
  cx?: number;
  faceY: number;
  faceScale: number;
  droop: boolean;
  opacity?: number;
  breathe?: boolean;
}) {
  return (
    <g className={breathe ? 'bd__breathe' : undefined} opacity={opacity}>
      <defs>
        <radialGradient id={`b-${uid}`} cx="34%" cy="22%" r="82%">
          <stop offset="0" stopColor={BODY.light} />
          <stop offset="48%" stopColor={BODY.mid} />
          <stop offset="100%" stopColor={BODY.deep} />
        </radialGradient>
        <radialGradient id={`u-${uid}`} cx="50%" cy="96%" r="62%">
          <stop offset="0" stopColor="#fdeecd" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#fdeecd" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`c-${uid}`}>
          <path d={d} />
        </clipPath>
      </defs>
      <path d={d} fill={`url(#b-${uid})`} />
      <g clipPath={`url(#c-${uid})`}>
        <ellipse cx="60" cy="92" rx="34" ry="30" fill={`url(#u-${uid})`} />
        <ellipse
          cx="42"
          cy="35"
          rx="13.4"
          ry="7.8"
          fill="#fff8e6"
          opacity="0.44"
          transform="rotate(-22 42 35)"
        />
      </g>
      <g transform={`translate(${cx} ${faceY})`}>
        <Face s={faceScale} droop={droop} />
      </g>
    </g>
  );
}

/* ------------------------------------------------------------ 1 撑开 */

const STRETCH = [
  { rx: 12, ry: 10, cy: 92, wob: 0.02, lobes: 3, fs: 0.3 },
  { rx: 26, ry: 23, cy: 74, wob: 0.03, lobes: 3, fs: 0.5 },
  { rx: 33, ry: 31, cy: 64, wob: 0.04, lobes: 3, fs: 0.82 },
  { rx: 36, ry: 38, cy: 61, wob: 0.06, lobes: 3, fs: 0.95 },
  { rx: 42, ry: 45, cy: 59, wob: 0.07, lobes: 4, fs: 1.05 },
  { rx: 50, ry: 51, cy: 57, wob: 0.08, lobes: 5, fs: 1.15 },
];

export function Stretch({ stage, pose }: P) {
  const uid = useId().replace(/:/g, '');
  const t = STRETCH[Math.min(stage, 5)];
  const droop = pose === 'wilt' || pose === 'shed';
  const d = potato(60, t.cy + (droop ? 4 : 0), t.rx, t.ry, t.wob, t.lobes);
  return <BeanBody d={d} uid={uid} faceY={t.cy - t.ry * 0.06} faceScale={t.fs} droop={droop} />;
}

/* ------------------------------------------------------------ 2 绽开 */

export function Unfold({ stage, pose }: P) {
  const uid = useId().replace(/:/g, '');
  const droop = pose === 'wilt' || pose === 'shed';
  const t = STRETCH[Math.min(stage, 5)];
  const layers = stage <= 1 ? 0 : stage === 2 ? 1 : stage === 3 ? 2 : 3;
  const d = potato(60, t.cy, t.rx, t.ry, t.wob * 0.5, 3);

  return (
    <g>
      {Array.from({ length: layers }, (_, i) => {
        const k = i + 1;
        const side = i % 2 === 0 ? -1 : 1;
        // 绕身体底部旋出去，层才会露在轮廓外——绕中心转的话整块还是被挡住
        return (
          <g key={i} transform={`rotate(${side * (16 + k * 13)} 60 ${t.cy + t.ry * 0.8})`}>
            <path
              d={potato(60 - side * k * 3, t.cy + k * 1.5, t.rx * (1 - k * 0.05), t.ry * (1 - k * 0.03), t.wob * 0.4, 3)}
              fill={i % 2 ? BODY.mid : BODY.light}
              opacity={0.9 - i * 0.16}
            />
          </g>
        );
      })}
      <BeanBody d={d} uid={uid} faceY={t.cy - t.ry * 0.06} faceScale={t.fs} droop={droop} />
    </g>
  );
}

/* ------------------------------------------------------------ 3 分身 */

const CLUSTER: [number, number, number][] = [
  [-52, 30, 0.5],
  [52, 34, 0.46],
  [-26, 50, 0.42],
  [27, 54, 0.44],
  [0, 40, 0.4],
];

export function Cluster({ stage, pose }: P) {
  const uid = useId().replace(/:/g, '');
  const droop = pose === 'wilt' || pose === 'shed';
  const n = stage <= 1 ? 0 : stage === 2 ? 1 : stage === 3 ? 2 : stage === 4 ? 3 : 5;
  const t = STRETCH[Math.min(stage, 5)];
  const d = potato(60, t.cy, t.rx, t.ry, t.wob * 0.5, 3);

  return (
    <g>
      {CLUSTER.slice(0, n).map(([dx, dy, s], i) => (
        <g key={i} opacity={0.92}>
          <BeanBody
            d={potato(60 + dx, t.cy + dy, t.rx * s, t.ry * s, 0.04, 3, 36)}
            uid={`${uid}-${i}`}
            cx={60 + dx}
            faceY={t.cy + dy}
            faceScale={t.fs * s * 1.35}
            droop={droop}
            breathe={false}
          />
        </g>
      ))}
      <BeanBody d={d} uid={uid} faceY={t.cy - t.ry * 0.06} faceScale={t.fs} droop={droop} />
    </g>
  );
}

/* ------------------------------------------------------------ 4 绒毛 */

export function Fuzz({ stage, pose }: P) {
  const uid = useId().replace(/:/g, '');
  const droop = pose === 'wilt' || pose === 'shed';
  const t = STRETCH[Math.min(stage, 5)];
  const d = potato(60, t.cy, t.rx, t.ry, t.wob * 0.5, 3);
  const spread = Math.max(0, stage - 1) * 0.34;
  const count = Math.round(10 + stage * 8);

  // 固定的伪随机：同一档每次一样，翻阶段时才动
  const hairs = Array.from({ length: count }, (_, i) => {
    const a = (i * 2.39996) % (Math.PI * 2);
    // 贴在轮廓上（0.96–1.14），飘远了就成了烟
    const r = 0.96 + ((i * 37) % 20) / 100;
    return {
      x: 60 + Math.cos(a) * t.rx * r * (1 + spread * 0.12),
      y: t.cy + Math.sin(a) * t.ry * r * (1 + spread * 0.12),
      s: (2.2 + ((i * 53) % 24) / 10) * (0.8 + spread * 0.3),
    };
  });

  return (
    <g>
      <defs>
        <radialGradient id={`f-${uid}`}>
          <stop offset="0" stopColor={BODY.light} stopOpacity="0.9" />
          <stop offset="100%" stopColor={BODY.mid} stopOpacity="0" />
        </radialGradient>
        <filter id={`bl-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.7" />
        </filter>
      </defs>
      <g filter={`url(#bl-${uid})`}>
        {hairs.map((h, i) => (
          <circle key={i} cx={h.x} cy={h.y} r={h.s} fill={`url(#f-${uid})`} />
        ))}
      </g>
      <BeanBody d={d} uid={uid} faceY={t.cy - t.ry * 0.06} faceScale={t.fs} droop={droop} />
    </g>
  );
}

export const BODIES = [
  { key: '1', name: '撑开', C: Stretch },
  { key: '2', name: '绽开', C: Unfold },
  { key: '3', name: '分身', C: Cluster },
  { key: '4', name: '绒毛', C: Fuzz },
] as const;

export function BodyFrame({ body, stage, pose }: { body: string; stage: number; pose: Pose }) {
  const C = BODIES.find((x) => x.key === body)?.C ?? Stretch;
  if (pose === 'bare') return null;
  const rot = pose === 'wilt' ? 6 : pose === 'shed' ? 10 : pose === 'buffer' ? 2 : 0;
  return (
    <svg className="bd" viewBox="0 0 120 130" aria-hidden>
      <g transform={`rotate(${rot} 60 100)`}>
        <C stage={stage} pose={pose} />
      </g>
    </svg>
  );
}
