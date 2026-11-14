import { useRef, useState } from 'react';
import { judgeTrace, type Point, type StrokeShape } from '@/learn/stroke';

/**
 * 描红：一条一笔地跟着写。
 *
 * 笔画本身就画在场上（不是垫着字体描）——他描的线与我们判的线是同一份数据，
 * 不会出现"字体里的字和判定的字差半个身位"这种怪事。
 *
 * 写错不记错、不落红：这一拍是练手，不是考。写歪了就抹掉这一笔重来，
 * 他不点对、箭头就不出来，所以最后一定收敛到写对。只在最后一笔落定时汇报一次。
 */

const BOX = 100;

type Props = {
  char: string;
  strokes: StrokeShape[];
  /** 汉字用田字格，字母用四线格：字母写在哪一条线上，本身就是教学内容 */
  grid?: 'box' | 'lines';
  onDone: () => void;
};

export function WriteBoard({ char, strokes, grid = 'box', onDone }: Props) {
  const [inking, setInking] = useState<Point[] | null>(null);
  /** 同一份手迹的 ref 版：一帧里连着来两个 pointermove 时，闭包里的 state 还是旧的 */
  const inkingRef = useRef<Point[] | null>(null);
  /** 已经写过的笔数：0..strokes.length */
  const [done, setDone] = useState(0);
  /** 写歪了摇一下：同一笔连着歪两次也要再摇，所以带计数 */
  const [miss, setMiss] = useState(0);
  const box = useRef<HTMLDivElement | null>(null);

  const applyInk = (points: Point[] | null) => {
    inkingRef.current = points;
    setInking(points);
  };

  const at = (event: React.PointerEvent): Point => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return [0, 0];
    return [
      Math.round(((event.clientX - rect.left) / rect.width) * BOX),
      Math.round(((event.clientY - rect.top) / rect.height) * BOX),
    ];
  };

  const down = (event: React.PointerEvent<HTMLDivElement>) => {
    if (done >= strokes.length) return;
    // 某些浏览器/自动化的合成事件里拿不到活动指针，捕获失败不该把这一笔弄丢
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* 不捕获也能写：手指出屏那一帧会断一下而已 */
    }
    applyInk([at(event)]);
  };

  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = inkingRef.current;
    if (!current) return;
    const point = at(event);
    const last = current[current.length - 1];
    // 隔得太近的点不收：一段描红能画上千个点，画的时候要省
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 2) return;
    applyInk([...current, point]);
  };

  const up = () => {
    const trace = inkingRef.current;
    if (!trace) return;
    applyInk(null);
    if (!judgeTrace(trace, strokes[done])) {
      setMiss((n) => n + 1);
      return;
    }
    const next = done + 1;
    setDone(next);
    if (next >= strokes.length) onDone();
  };

  const live = inking
    ? inking.map((point, i) => `${i === 0 ? 'M' : 'L'}${point[0]} ${point[1]}`).join(' ')
    : null;

  return (
    <div className="write">
      <div
        ref={box}
        className="write__box"
        data-miss={miss}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        role="group"
        aria-label={`写一遍「${char}」`}
      >
        <svg viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden>
          {/* 田字格：孩子写的时候要一个中心参照 */}
          {grid === 'box' ? (
            <path className="write__grid" d={`M${BOX / 2} 0V${BOX}M0 ${BOX / 2}H${BOX}`} />
          ) : (
            <path className="write__grid" d={`M0 ${BOX * 0.33}H${BOX}M0 ${BOX * 0.5}H${BOX}M0 ${BOX * 0.66}H${BOX}`} />
          )}
          {strokes.map((stroke, i) => {
            const d = stroke.map((point, k) => `${k === 0 ? 'M' : 'L'}${point[0]} ${point[1]}`).join(' ');
            const state = i < done ? 'done' : i === done ? 'now' : 'todo';
            return <path key={`${i}-${d}`} className={`write__stroke is-${state}`} d={d} />;
          })}
          {/* 这一笔从哪起：一个呼吸的点，孩子看得见起点就敢下手 */}
          {done < strokes.length && (
            <circle className="write__dot" cx={strokes[done][0][0]} cy={strokes[done][0][1]} r="5" />
          )}
          {live && <path className="write__live" d={live} />}
        </svg>
      </div>
    </div>
  );
}
