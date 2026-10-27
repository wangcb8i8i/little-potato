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

export function SpeakerGlyph({ size = 28, className }: Props) {
  return (
    <svg {...base} width={size} height={size} className={className}>
      <path d="M4 9.5h3.2L11.5 6v12L7.2 14.5H4v-5Z" fill="currentColor" stroke="none" />
      <path d="M15 8.6a4.6 4.6 0 0 1 0 6.8M17.6 6a8 8 0 0 1 0 12" />
    </svg>
  );
}
