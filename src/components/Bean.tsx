type Mood = 'calm' | 'happy' | 'oops';

/** 答对时的姿态。豆子没有手和腿，反应只能落在眼睛与朝向上 */
type Pose = 'squint' | 'wide' | 'turn';

type Props = { size?: number; mood?: Mood; pose?: Pose; className?: string; idle?: boolean };

/** 小豆：豆子伙伴。扁平色块，不描边；只换表情与歪头，不变形、不换装。
 *  `idle` 打开待机的呼吸与眨眼，只有一直看着他的页面（首页）需要。 */
export function Bean({ size = 132, mood = 'calm', pose, className, idle }: Props) {
  const tilt =
    mood === 'oops' ? 'rotate(-9 60 74)' : pose === 'turn' ? 'rotate(-13 60 74)' : undefined;
  return (
    <svg
      viewBox="0 0 120 130"
      width={size}
      height={(size / 120) * 130}
      className={[className, idle ? 'bean--idle' : '', pose ? `bean--${pose}` : ''].filter(Boolean).join(' ')}
      aria-hidden
    >
      <ellipse cx="60" cy="104" rx="24" ry="4.6" fill="rgba(61,50,38,0.08)" />
      <g transform={tilt}>
        <path d="M60 22c17.4 0 30 15.6 30 35 0 21.4-13.4 37.6-30 37.6S30 78.4 30 57c0-19.4 12.6-35 30-35Z" fill="#f0c37e" />
        <ellipse cx="60" cy="74" rx="16" ry="12" fill="#f9dfb2" opacity="0.75" />
        <g className="bean__eyes">
          <ellipse cx="49" cy="56" rx="3.6" ry="4" fill="#4a3f33" />
          <ellipse cx="71" cy="56" rx="3.6" ry="4" fill="#4a3f33" />
        </g>
        {mood !== 'oops' && (
          <>
            <circle cx="43" cy="66" r="4" fill="#e8a17f" opacity="0.4" />
            <circle cx="77" cy="66" r="4" fill="#e8a17f" opacity="0.4" />
          </>
        )}
        {mood === 'happy' ? (
          <path className="bean__mouth" d="M50 66c2.2 7 6.2 10.6 10 10.6s7.8-3.6 10-10.6Z" fill="#4a3f33" stroke="none" />
        ) : mood === 'oops' ? (
          <path className="bean__mouth" d="M54 72h12" fill="none" stroke="#4a3f33" strokeWidth="2.6" strokeLinecap="round" />
        ) : (
          <path
            className="bean__mouth"
            d="M54 71c2 2.6 4 3.6 6 3.6s4-1 6-3.6"
            fill="none"
            stroke="#4a3f33"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}
        <path d="M60 25v-9" stroke="#6aa86a" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 16c-7-1-11-6-11-12 6 0 10 4 11 12Z" fill="#7cbb7c" />
        <path d="M60 16c7-1 11-6 11-12-6 0-10 4-11 12Z" fill="#8cc98c" />
      </g>
    </svg>
  );
}
