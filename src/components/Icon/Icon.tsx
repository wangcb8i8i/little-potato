import type { ReactNode } from 'react';
import type { IconName } from '@/types';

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
  bag: (
    <>
      <path d="M4.5 9h15l-1.2 10.2a2 2 0 0 1-2 1.8H7.7a2 2 0 0 1-2-1.8L4.5 9Z" />
      <path
        d="M9 9V7a3 3 0 0 1 6 0v2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  bottle: (
    <>
      <rect x="10" y="3" width="4" height="3" rx="1" />
      <rect x="8.5" y="6" width="7" height="2" rx="1" />
      <path d="M9 8h6v11a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2V8Z" />
    </>
  ),
  apple: (
    <>
      <circle cx="12" cy="14" r="7" />
      <path
        d="M12 7c0-2.2 1.6-4 4-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M12 7c-1.8 0-3-1-3-2.2 1.8-.8 3 .2 3 2.2Z" />
    </>
  ),
  hat: (
    <>
      <path d="M7 17.5c0-5 2-8.5 5-8.5s5 3.5 5 8.5H7Z" />
      <path
        d="M4 17.5h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  book: (
    <>
      <path d="M5 5h5a3 3 0 0 1 3 3v11a2 2 0 0 0-2-2H5V5Z" />
      <path d="M19 5h-2a3 3 0 0 0-3 3v11a2 2 0 0 1 2-2h3V5Z" />
    </>
  ),
  pencil: (
    <>
      <path d="m5 19 1.2-4.2L16.4 4.6a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L9.2 17.8 5 19Z" />
      <path
        d="m14.5 6.5 3 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path
        d="M4.5 10.5c4 2 11 2 15 0M4.5 14c4-2 11-2 15 0"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.8"
      />
    </>
  ),
  cup: (
    <>
      <path d="M6 8h10v8a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V8Z" />
      <path
        d="M16 10h2a2 2 0 0 1 0 4h-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </>
  ),
  door: (
    <>
      <path d="M6 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14" />
      <path
        d="M4 20h16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="12" r="1.2" fill="var(--color-bg)" />
    </>
  ),
  up: <path d="m12 5 6 7h-4v7h-4v-7H6l6-7Z" />,
  down: <path d="m12 19-6-7h4V5h4v7h4l-6 7Z" />,
  balloon: (
    <>
      <circle cx="12" cy="9.5" r="6" />
      <path
        d="M12 15.5v4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M10 21h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  cat: (
    <>
      <path d="M5 10 6 4l4.5 3h3L18 4l1 6c0 5-3 9-7 9s-7-4-7-9Z" />
      <circle cx="9.5" cy="11" r="1" fill="var(--color-bg)" />
      <circle cx="14.5" cy="11" r="1" fill="var(--color-bg)" />
    </>
  ),
  dog: (
    <>
      <circle cx="12" cy="12" r="6" />
      <path d="M6 7c-2 1-3 4-2 7 2-1 3-3 3-5V7ZM18 7c2 1 3 4 2 7-2-1-3-3-3-5V7Z" />
      <circle cx="10" cy="11" r="0.9" fill="var(--color-bg)" />
      <circle cx="14" cy="11" r="0.9" fill="var(--color-bg)" />
    </>
  ),
  bird: (
    <>
      <path d="M4 13c0-4 3.5-7 8-7 4 0 7 2.5 7 6 0 3.5-3 6-7 6-4.5 0-8-2-8-5Z" />
      <path d="m19 11 2.5 1.5L19 14v-3Z" />
      <circle cx="15" cy="10" r="0.9" fill="var(--color-bg)" />
    </>
  ),
  fish: (
    <>
      <ellipse cx="11" cy="12" rx="7" ry="4.5" />
      <path d="m18 12 3-3v6l-3-3Z" />
      <circle cx="8" cy="11" r="0.9" fill="var(--color-bg)" />
    </>
  ),
  rabbit: (
    <>
      <ellipse cx="9" cy="6" rx="1.8" ry="4" />
      <ellipse cx="15" cy="6" rx="1.8" ry="4" />
      <circle cx="12" cy="15" r="6" />
      <circle cx="10" cy="14" r="0.9" fill="var(--color-bg)" />
      <circle cx="14" cy="14" r="0.9" fill="var(--color-bg)" />
    </>
  ),
  bear: (
    <>
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="17" cy="7" r="2.5" />
      <circle cx="12" cy="13" r="6.5" />
      <circle cx="10" cy="12" r="0.9" fill="var(--color-bg)" />
      <circle cx="14" cy="12" r="0.9" fill="var(--color-bg)" />
      <ellipse cx="12" cy="16" rx="2" ry="1.4" fill="var(--color-bg)" />
    </>
  ),
  bread: (
    <path d="M4 11c0-3 3-5 8-5s8 2 8 5v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-5Z" />
  ),
  milk: (
    <>
      <path d="M8 4h6l3 4v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" />
      <path
        d="M8 8h6"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.6"
      />
    </>
  ),
  egg: <ellipse cx="12" cy="13" rx="5" ry="7" />,
  carrot: (
    <>
      <path d="m12 21-4-9 6-2 3 3-5 8Z" />
      <path d="M13 10c0-3 1-5 3-6-1 3-1 5 0 6M12 10c-2-2-4-2-5-1 2 1 3 2 4 3" />
    </>
  ),
  cookie: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="9.5" cy="10" r="1.1" fill="var(--color-bg)" />
      <circle cx="14" cy="9.5" r="0.9" fill="var(--color-bg)" />
      <circle cx="12" cy="14.5" r="1" fill="var(--color-bg)" />
      <circle cx="15.5" cy="13.5" r="0.8" fill="var(--color-bg)" />
    </>
  ),
  ruler: (
    <>
      <rect x="3" y="9" width="18" height="6" rx="1.5" />
      <path
        d="M7 9v2M11 9v3M15 9v2M19 9v3"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.4"
      />
    </>
  ),
  eraser: (
    <path d="m5 16 8-8a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-5 5H8l-3-3Z" />
  ),
  crayon: (
    <>
      <path d="M9 4h6v13l-3 4-3-4V4Z" />
      <path
        d="M9 8h6"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.4"
      />
    </>
  ),
  scissors: (
    <>
      <circle
        cx="7"
        cy="17"
        r="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle
        cx="17"
        cy="17"
        r="2.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M9 15 18 5M15 15 6 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  notebook: (
    <>
      <rect x="6" y="4" width="13" height="16" rx="2" />
      <path
        d="M6 8h3M6 12h3M6 16h3"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.6"
      />
    </>
  ),
  triangle: <path d="m12 4 9 16H3L12 4Z" />,
  rectangle: <rect x="4" y="7" width="16" height="10" rx="2" />,
  diamond: <path d="M12 3 21 12l-9 9-9-9 9-9Z" />,
  heart: (
    <path d="M12 20s-7-4.5-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.5-7 9-7 9Z" />
  ),
  oval: <ellipse cx="12" cy="12" rx="9" ry="6" />,
  hexagon: <path d="M7 4h10l4 8-4 8H7l-4-8 4-8Z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path
        d="M12 7v5l3 2"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  shoe: (
    <path d="M4 16c0-3 2-6 4-8l2 3 4 2c2 1 4 1 5 2 1 1 1 3-1 3H5c-.6 0-1-.4-1-1v-1Z" />
  ),
  umbrella: (
    <>
      <path d="M3 12a9 9 0 0 1 18 0H3Z" />
      <path
        d="M12 12v6a2 2 0 0 0 4 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  bus: (
    <>
      <rect x="3" y="5" width="18" height="12" rx="2" />
      <path
        d="M3 10h18M8 5v5M16 5v5"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.6"
      />
      <circle cx="7" cy="19" r="1.6" />
      <circle cx="17" cy="19" r="1.6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <path
        d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  cloud: (
    <path d="M7 18a4 4 0 0 1-.6-8 6 6 0 0 1 11.4 1.5A3.5 3.5 0 0 1 17.5 18H7Z" />
  ),
  tree: (
    <>
      <circle cx="12" cy="9" r="6" />
      <rect x="10.5" y="14" width="3" height="7" rx="1" />
    </>
  ),
  leaf: (
    <>
      <path d="M20 4c-9 0-14 4-14 10 0 2 1 4 3 5 6 0 11-6 11-15Z" />
      <path
        d="M7 18 17 7"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </>
  ),
  'face-happy': (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="1.2" fill="var(--color-bg)" />
      <circle cx="15" cy="10" r="1.2" fill="var(--color-bg)" />
      <path
        d="M8 14a4.5 4.5 0 0 0 8 0"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  'face-sad': (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10" r="1.2" fill="var(--color-bg)" />
      <circle cx="15" cy="10" r="1.2" fill="var(--color-bg)" />
      <path
        d="M8 16a4.5 4.5 0 0 1 8 0"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </>
  ),
  'face-angry': (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="10.5" r="1.2" fill="var(--color-bg)" />
      <circle cx="15" cy="10.5" r="1.2" fill="var(--color-bg)" />
      <path
        d="M6.8 7.6 10 9M17.2 7.6 14 9"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M9 16h6"
        fill="none"
        stroke="var(--color-bg)"
        strokeWidth="1.8"
        strokeLinecap="round"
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
