import { useId } from 'react';

type Mood = 'calm' | 'focus' | 'happy' | 'grin' | 'gasp' | 'droop' | 'proud';

/** 答对时的姿态。豆子没有手和腿，反应只能落在眼睛与朝向上 */
type Pose = 'squint' | 'wide' | 'turn' | 'think';

type Props = { size?: number; mood?: Mood; pose?: Pose; className?: string; idle?: boolean };

const DARK = '#4a3f33';

/**
 * 形象约束（改之前先读）：
 * - 净面：不描边。体积只有两样东西——一层极淡的径向渐变，一块左上柔光。不许加线、不许在眼睛里加高光点
 *   （加了高光点就是软陶那一支，这一支的价值就在"干净"）
 * - 比例：宽 69、高 70，下限压得低。眼睛中心钉在 y=59。`play.css` 里
 *   bean--squint / bean--wide 的 transform-origin 写的是 60px 59；挪眼睛等于把那一档动画挪歪
 * - 只换表情、嘴与歪头；不加手脚、不换装
 * - 画布 120×130。三层钩子各管一摊，不许合并：`bean__idle` 只做待机呼吸，
 *   `bean__lids` 只做眨眼，外层的 `bean__eyes` 留给反应去压；合成一层就会互相顶掉
 */
const BODY_PATH =
  'M60 26c20.6 0 34.4 11.6 34.4 29 0 21.6-15.4 41-34.4 41S25.6 76.6 25.6 55C25.6 37.6 39.4 26 60 26Z';

/** 芽叶：两片不对称，右片大、左片小，茎从豆顶偏出来 */
function Sprout() {
  return (
    <g className="bean__leaf">
      <path d="M60 29c.8-6 .6-10-.8-13.6" stroke="#68a868" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path d="M59.4 20.6c-7.6-1.4-12-5.8-12.8-12.4 7.6.6 12 5.2 12.8 12.4Z" fill="#77bb77" />
      <path d="M60.6 19.4c9.4-1.6 15-7.8 15.8-16.2-9 .8-14.4 6.8-15.8 16.2Z" fill="#9dd894" />
    </g>
  );
}

/** 眼睛：六种看法。笑眼是两个上弯，惊讶是圆睁，委屈是眼角垂下来 */
/** 眼睛的形状。外面那层 `bean__eyes` 留给反应去压（闭嘴/放大/眯/翻），
 *  里面那层 `bean__lids` 只负责待机眨眼——两层不能合，合了一起眨与一起压会互相顶掉 */
function eyesOf(mood: Mood) {
  if (mood === 'grin' || mood === 'proud') {
    return (
      <g fill="none" stroke={DARK} strokeWidth="2.8" strokeLinecap="round">
        <path d="M43.8 59.6c1.7-4.4 6.6-4.4 8.4 0" />
        <path d="M67.8 59.6c1.7-4.4 6.6-4.4 8.4 0" />
      </g>
    );
  }
  if (mood === 'gasp') {
    return (
      <g fill={DARK}>
        <ellipse cx="48" cy="58" rx="5.3" ry="6" />
        <ellipse cx="72" cy="58" rx="5.3" ry="6" />
      </g>
    );
  }
  if (mood === 'droop') {
    return (
      <g>
        <g fill={DARK}>
          <ellipse cx="48" cy="60.6" rx="3.6" ry="4" />
          <ellipse cx="72" cy="60.6" rx="3.6" ry="4" />
        </g>
        {/* 眉毛往外垂：眼睛自己垂不下来，靠眉的斜度说 */}
        <g stroke={DARK} strokeWidth="2.4" strokeLinecap="round" opacity="0.8" fill="none">
          <path d="M42.4 56.6l7.6-3" />
          <path d="M77.6 56.6l-7.6-3" />
        </g>
      </g>
    );
  }
  if (mood === 'focus') {
    return (
      <g fill={DARK}>
        <ellipse cx="48" cy="59" rx="4" ry="2.7" />
        <ellipse cx="72" cy="59" rx="4" ry="2.7" />
      </g>
    );
  }
  if (mood === 'happy') {
    return (
      <g fill={DARK}>
        <ellipse cx="48" cy="58.6" rx="4.5" ry="5.1" />
        <ellipse cx="72" cy="58.6" rx="4.5" ry="5.1" />
      </g>
    );
  }
  return (
    <g fill={DARK}>
      <ellipse cx="48" cy="59" rx="5.2" ry="5.8" />
      <ellipse cx="72" cy="59" rx="5.2" ry="5.8" />
    </g>
  );
}

function Eyes({ mood }: { mood: Mood }) {
  return (
    <g className="bean__eyes">
      <g className="bean__lids">{eyesOf(mood)}</g>
    </g>
  );
}

/** 嘴：从抿着到咧开、圆张、下垂。所有嘴都挂 bean__mouth，吞咽/吸气靠 CSS 再变形 */
function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'grin':
      return <path className="bean__mouth" d="M46 67c3 12.4 8.6 17 14 17s11-4.6 14-17Z" fill={DARK} />;
    case 'happy':
      return <path className="bean__mouth" d="M50 69c2.2 7 6.2 10.6 10 10.6s7.8-3.6 10-10.6Z" fill={DARK} />;
    case 'gasp':
      return <ellipse className="bean__mouth" cx="60" cy="76" rx="5.4" ry="6.4" fill={DARK} />;
    case 'droop':
      return (
        <path
          className="bean__mouth"
          d="M53.5 77.5c2.2-2.6 4.2-3.6 6.5-3.6s4.3 1 6.5 3.6"
          fill="none"
          stroke={DARK}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      );
    case 'focus':
      return <path className="bean__mouth" d="M54 74.6h12" fill="none" stroke={DARK} strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />;
    default:
      return (
        <path
          className="bean__mouth"
          d="M53.5 72.4c2.2 3 4.4 4.2 6.5 4.2s4.3-1.2 6.5-4.2"
          fill="none"
          stroke={DARK}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      );
  }
}

/** 小土豆：豆子伙伴。净面——一块平色，只靠一层极淡的径向渐变与一块左上柔光起身。
 *  `idle` 打开待机的呼吸、眨眼与芽叶摆动，只有一直看着他的页面（首页）需要。 */
export function Bean({ size = 132, mood = 'calm', pose, className, idle }: Props) {
  const uid = useId().replace(/:/g, '');
  const bodyId = `bean-body-${uid}`;
  const underId = `bean-under-${uid}`;
  const clipId = `bean-clip-${uid}`;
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
      <defs>
        <radialGradient id={bodyId} cx="34%" cy="22%" r="82%">
          <stop offset="0" stopColor="#fce2b0" />
          <stop offset="48%" stopColor="#f2c47c" />
          <stop offset="100%" stopColor="#dba25a" />
        </radialGradient>
        <radialGradient id={underId} cx="50%" cy="96%" r="62%">
          <stop offset="0" stopColor="#fdeecd" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#fdeecd" stopOpacity="0" />
        </radialGradient>
        <clipPath id={clipId}>
          <path d={BODY_PATH} />
        </clipPath>
      </defs>

      <ellipse className="bean__shadow" cx="60" cy="102" rx="32" ry="4.6" fill="#3d3226" opacity="0.1" />

      <g className="bean__idle">
        <g transform={tilt}>
        <Sprout />
        <path d={BODY_PATH} fill={`url(#${bodyId})`} />
        <g clipPath={`url(#${clipId})`}>
          <ellipse cx="60" cy="92" rx="30" ry="26" fill={`url(#${underId})`} />
          <g fill="#c68a46" opacity="0.3">
            <ellipse cx="45" cy="84" rx="2.1" ry="1.6" />
            <ellipse cx="73" cy="85" rx="2.3" ry="1.7" />
            <ellipse cx="87" cy="74" rx="1.6" ry="1.2" />
            <ellipse cx="33" cy="63" rx="1.5" ry="1.1" />
          </g>
          <ellipse cx="42" cy="35" rx="13.4" ry="7.8" fill="#fff8e6" opacity="0.44" transform="rotate(-22 42 35)" />
          {blush && (
            <>
              <ellipse cx="35" cy="68" rx="5.4" ry="3.2" fill="#e78d6a" opacity="0.26" />
              <ellipse cx="85" cy="68" rx="5.4" ry="3.2" fill="#e78d6a" opacity="0.26" />
            </>
          )}
        </g>
        <Eyes mood={mood} />
        <Mouth mood={mood} />
        </g>
      </g>
    </svg>
  );
}
