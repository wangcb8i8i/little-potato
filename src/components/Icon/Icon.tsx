import type { ReactNode } from 'react';

export type IconName =
  | 'play'
  | 'home'
  | 'sound-on'
  | 'sound-off'
  | 'parent'
  | 'back'
  | 'circle'
  | 'star'
  | 'square'
  | 'sticker';

type Props = {
  name: IconName;
  size?: number;
};

const icons: Record<IconName, ReactNode> = {
  play: <path d="M9 6.5v11l9-5.5-9-5.5Z" />,
  home: (
    <path d="M4 11.2 12 5l8 6.2V19a1 1 0 0 1-1 1h-5v-5h-4v5H5a1 1 0 0 1-1-1v-7.8Z" />
  ),
  'sound-on': (
    <>
      <path d="M4 9.5h3l4-3v11l-4-3H4v-5Z" />
      <path
        d="M15 8.5a5 5 0 0 1 0 7"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M17.5 6a8 8 0 0 1 0 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  'sound-off': (
    <>
      <path d="M4 9.5h3l4-3v11l-4-3H4v-5Z" />
      <path
        d="m15 9 5 6M20 9l-5 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  parent: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
      <circle cx="17" cy="9" r="2.4" />
      <path d="M14.2 19a4.2 4.2 0 0 1 6.8 0" />
    </>
  ),
  back: (
    <path
      d="M14.5 5 7.5 12l7 7"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  circle: <circle cx="12" cy="12" r="8" />,
  star: (
    <path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
  ),
  square: <rect x="4.5" y="4.5" width="15" height="15" rx="4" />,
  sticker: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path
        d="m12 7.6 1.4 2.9 3.2.5-2.3 2.2.6 3.2-2.9-1.5-2.9 1.5.6-3.2-2.3-2.2 3.2-.5L12 7.6Z"
        fill="var(--color-bg)"
      />
    </>
  ),
};

export function Icon({ name, size = 24 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      {icons[name]}
    </svg>
  );
}
