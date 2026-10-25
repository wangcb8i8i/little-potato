/** 四个声调的走向：一声平、二声升、三声拐、四声降 */
const TONE_CURVE: Record<number, string> = {
  1: 'M6 10C32 9 68 9 94 10',
  2: 'M6 30C34 28 60 20 94 8',
  3: 'M6 14C26 34 52 36 94 8',
  4: 'M6 8C38 10 68 22 94 32',
};

/**
 * 声调的走势。标调题靠它分辨调号——
 * ˉ ˊ ˇ ˋ 四个符号在 40px 上几乎一样，走向一眼就能分开。
 */
export function ToneCurve({ tone }: { tone: number }) {
  const d = TONE_CURVE[tone];
  if (!d) return <span className="tone-curve" />;
  return (
    <svg className="tone-curve" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden>
      <path d={d} />
    </svg>
  );
}
