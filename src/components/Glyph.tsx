type Props = { size?: number; className?: string };

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function PlayGlyph({ size = 60, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M9 5.5v13l10-6.5-10-6.5Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SpeakerGlyph({ size = 28, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M4 9.5h3.2L11.5 6v12L7.2 14.5H4v-5Z" fill="currentColor" stroke="none" />
      <path d="M15 8.6a4.6 4.6 0 0 1 0 6.8M17.6 6a8 8 0 0 1 0 12" />
    </svg>
  );
}

export function CrossGlyph({ size = 28, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M7 7l10 10M17 7L7 17" strokeWidth={3} />
    </svg>
  );
}

export function CheckGlyph({ size = 46, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M4.5 12.5 9.5 17.5 19.5 6.5" strokeWidth={3} />
    </svg>
  );
}

export function RetryGlyph({ size = 40, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M4.6 12a7.4 7.4 0 1 0 2.4-5.4" />
      <path d="M4 4.2v4.4h4.4" />
    </svg>
  );
}

export function StarGlyph({ size = 24, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path
        d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6L3.2 9.7l6.1-.9L12 3.2Z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}

/** 家长入口：一个大人 + 一个小孩，避免用齿轮（远看像太阳） */
export function ParentGlyph({ size = 28, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <circle cx="8.6" cy="7.4" r="2.8" />
      <path d="M3.4 19.2c0-2.9 2.3-5 5.2-5s5.2 2.1 5.2 5" />
      <circle cx="17.2" cy="11" r="2.1" />
      <path d="M13.8 19.2c0-1.9 1.5-3.3 3.4-3.3s3.4 1.4 3.4 3.3" />
    </svg>
  );
}

/** 回家：完成页的主按钮 */
export function HouseGlyph({ size = 40, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M4 11.2 12 4l8 7.2" />
      <path d="M6.2 10v9.2h11.6V10" />
      <path d="M10.2 19.2v-4.6h3.6v4.6" />
    </svg>
  );
}

export function ExitGlyph({ size = 24, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M13 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H13" />
      <path d="M10.5 12H20M20 12l-3.2-3.2M20 12l-3.2 3.2" />
    </svg>
  );
}

export function PlusGlyph({ size = 30, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M12 5v14M5 12h14" strokeWidth={2.6} />
    </svg>
  );
}

/** 拼音用小写 a，和实际字母一致；大写 A 会让人以为是英文字母表 */
export function LetterGlyph({ size = 30, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M14.6 11.2a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z" />
      <path d="M18 8.6v12" />
    </svg>
  );
}

export function BookGlyph({ size = 30, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M4.6 5.2h5.2c1.2 0 2.2 1 2.2 2.2v11.4c0-1.2-1-2.2-2.2-2.2H4.6V5.2Z" />
      <path d="M19.4 5.2h-5.2c-1.2 0-2.2 1-2.2 2.2v11.4c0-1.2 1-2.2 2.2-2.2h5.2V5.2Z" />
    </svg>
  );
}
