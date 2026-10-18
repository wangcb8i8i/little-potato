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
