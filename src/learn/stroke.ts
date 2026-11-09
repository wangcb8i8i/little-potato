/**
 * 描红：一条一笔地跟着写。
 *
 * 没有语音识别也没有手写识别，所以这里不判"写得像不像字"——
 * 只判**这一笔从哪起、往哪走**。起点、方向、长度三件事都对，就算这一笔写过了。
 * 判笔顺不需要识别器，需要的是笔顺数据（0–100 的方格，y 向下）。
 *
 * 这一份只有判定，不带数据：数据在 `charLesson.ts`（那边已经拖着 JSON），
 * 而这一份要能被自检直接 import。
 */

export type Point = readonly [number, number];
export type StrokeShape = readonly Point[];

/** 起点允许偏这么多（方格边长 100）：手指落下去的位置本来就粗 */
const START_TOL = 24;
/** 收笔允许偏更多：孩子收不干净，但方向对了就是这一笔 */
const END_TOL = 30;
/** 方向余弦下限：约 63° 之内都算"往那边走" */
const DIR_MIN = 0.45;
/** 拖得太短不算写：一碰就过的动作不该判过 */
const LEN_MIN = 0.45;
/** 带拐的笔必须拐到：手指得从拐点附近经过，不能一条斜线抄过去 */
const CORNER_TOL = 26;

const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** 折线总长 */
function lengthOf(points: readonly Point[]): number {
  let sum = 0;
  for (let i = 1; i < points.length; i++) sum += dist(points[i - 1], points[i]);
  return sum;
}

/**
 * 这一笔写对了吗。
 *
 * @param trace 他手指走过的那串点
 * @param target 这一笔的标准形状（至少两点）
 */
export function judgeTrace(trace: readonly Point[], target: StrokeShape): boolean {
  if (trace.length < 2 || target.length < 2) return false;
  const from = trace[0];
  const to = trace[trace.length - 1];
  const wantFrom = target[0];
  const wantTo = target[target.length - 1];

  if (dist(from, wantFrom) > START_TOL) return false;
  if (dist(to, wantTo) > END_TOL) return false;

  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  const wantLen = lengthOf(target);
  if (len < wantLen * LEN_MIN) return false;

  const wx = wantTo[0] - wantFrom[0];
  const wy = wantTo[1] - wantFrom[1];
  const want = Math.hypot(wx, wy) || 1;
  // 横折这种带拐的笔：比的是"起笔到收笔"的大方向，不是每一段的走向
  if ((dx * wx + dy * wy) / (len * want) < DIR_MIN) return false;

  // 但拐点得真的经过：否则一条斜线也能把「横折」抄过去
  for (let i = 1; i < target.length - 1; i++) {
    const corner = target[i];
    const near = Math.min(...trace.map((point) => dist(point, corner)));
    if (near > CORNER_TOL) return false;
  }
  return true;
}
