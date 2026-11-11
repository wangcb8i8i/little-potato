type Mood = 'calm' | 'focus' | 'happy' | 'grin' | 'gasp' | 'droop' | 'proud';

/** 答对时的姿态。豆子没有手和腿，反应只能落在眼睛与朝向上 */
type Pose = 'squint' | 'wide' | 'turn' | 'think';

type Props = { size?: number; mood?: Mood; pose?: Pose; className?: string; idle?: boolean };

const DARK = '#4a3f33';

/** 眼睛：六种看法。笑眼是两个上弯，惊讶是圆睁，委屈是眼角垂下来 */
function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'grin' || mood === 'proud') {
    return (
      <g className="bean__eyes" fill="none" stroke={DARK} strokeWidth={2.6} strokeLinecap="round">
        <path d="M44.5 57.5c1.7-4.2 6.3-4.2 8 0" />
        <path d="M67.5 57.5c1.7-4.2 6.3-4.2 8 0" />
      </g>
    );
  }
  if (mood === 'gasp') {
    return (
      <g className="bean__eyes" fill={DARK}>
        <ellipse cx="49" cy="55.5" rx="4.8" ry="5.4" />
        <ellipse cx="71" cy="55.5" rx="4.8" ry="5.4" />
      </g>
    );
  }
  if (mood === 'droop') {
    return (
      <g className="bean__eyes">
        <g fill={DARK}>
          <ellipse cx="49" cy="58" rx="3.4" ry="3.6" />
          <ellipse cx="71" cy="58" rx="3.4" ry="3.6" />
        </g>
        {/* 眉毛往外垂：眼睛自己垂不下来，靠眉的斜度说 */}
        {/* 委屈是内端扬、外端垂；反过来就是生气 */}
        <g stroke={DARK} strokeWidth={2.2} strokeLinecap="round" opacity="0.75">
          <path d="M43.5 54l7.5-3" />
          <path d="M76.5 54l-7.5-3" />
        </g>
      </g>
    );
  }
  if (mood === 'focus') {
    return (
      <g className="bean__eyes" fill={DARK}>
        <ellipse cx="49" cy="56" rx="3.8" ry="2.6" />
        <ellipse cx="71" cy="56" rx="3.8" ry="2.6" />
      </g>
    );
  }
  return (
    <g className="bean__eyes" fill={DARK}>
      <ellipse cx="49" cy="56" rx="3.6" ry="4" />
      <ellipse cx="71" cy="56" rx="3.6" ry="4" />
    </g>
  );
}

/** 嘴：从抿着到咧开、圆张、下垂。所有嘴都挂 bean__mouth，吞咽/吸气靠 CSS 再变形 */
function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'grin':
      return <path className="bean__mouth" d="M46 64c3 12.4 8.6 17 14 17s11-4.6 14-17Z" fill={DARK} />;
    case 'happy':
      return <path className="bean__mouth" d="M50 66c2.2 7 6.2 10.6 10 10.6s7.8-3.6 10-10.6Z" fill={DARK} />;
    case 'gasp':
      return <ellipse className="bean__mouth" cx="60" cy="73" rx="5.4" ry="6.4" fill={DARK} />;
    case 'droop':
      return (
        <path
          className="bean__mouth"
          d="M53.5 74.5c2.2-2.6 4.2-3.6 6.5-3.6s4.3 1 6.5 3.6"
          fill="none"
          stroke={DARK}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      );
    case 'focus':
      return <path className="bean__mouth" d="M54 71.5h12" fill="none" stroke={DARK} strokeWidth={2.2} strokeLinecap="round" opacity="0.8" />;
    default:
      return (
        <path
          className="bean__mouth"
          d="M54 71c2 2.6 4 3.6 6 3.6s4-1 6-3.6"
          fill="none"
          stroke={DARK}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      );
  }
}

/** 小土豆（小土豆）：豆子伙伴。扁平色块，不描边；只换表情与歪头，不变形、不换装。
 *  `idle` 打开待机的呼吸与眨眼，只有一直看着他的页面（首页）需要。 */
export function Bean({ size = 132, mood = 'calm', pose, className, idle }: Props) {
  const tilt =
    mood === 'gasp'
      ? 'rotate(-9 60 74)'
      : pose === 'turn'
        ? 'rotate(-13 60 74)'
        : pose === 'think'
          ? 'rotate(6 60 74)'
          : undefined;
  const blush = mood !== 'gasp' && mood !== 'droop';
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
        <Eyes mood={mood} />
        {blush && (
          <>
            <circle cx="43" cy="66" r="4" fill="#e8a17f" opacity="0.4" />
            <circle cx="77" cy="66" r="4" fill="#e8a17f" opacity="0.4" />
          </>
        )}
        <Mouth mood={mood} />
        <path d="M60 25v-9" stroke="#6aa86a" strokeWidth="3" strokeLinecap="round" />
        <path d="M60 16c-7-1-11-6-11-12 6 0 10 4 11 12Z" fill="#7cbb7c" />
        <path d="M60 16c7-1 11-6 11-12-6 0-10 4-11 12Z" fill="#8cc98c" />
      </g>
    </svg>
  );
}
