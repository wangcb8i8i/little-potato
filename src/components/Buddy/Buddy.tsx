import type { ReactNode } from 'react';
import type { BuddyMood } from '@/types';
import styles from './Buddy.module.css';

type Props = {
  mood?: BuddyMood;
  size?: number;
};

const mouths: Record<BuddyMood, ReactNode> = {
  neutral: (
    <path
      d="M50 74h20"
      fill="none"
      stroke="#3d3226"
      strokeWidth="3"
      strokeLinecap="round"
    />
  ),
  happy: (
    <path
      d="M48 71c4 9 20 9 24 0"
      fill="none"
      stroke="#3d3226"
      strokeWidth="3"
      strokeLinecap="round"
    />
  ),
  encouraging: <circle cx="60" cy="75" r="4.5" fill="#3d3226" />,
};

export function Buddy({ mood = 'neutral', size = 140 }: Props) {
  return (
    <div className={`${styles.wrap} ${styles.float}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 130"
        role="img"
        aria-label="小勇士伙伴"
      >
        <ellipse cx="60" cy="119" rx="30" ry="6" fill="rgba(61,50,38,0.08)" />
        <rect x="14" y="64" width="14" height="28" rx="7" fill="#f59e0b" />
        <rect x="92" y="64" width="14" height="28" rx="7" fill="#f59e0b" />
        <ellipse cx="44" cy="116" rx="10" ry="7" fill="#f59e0b" />
        <ellipse cx="76" cy="116" rx="10" ry="7" fill="#f59e0b" />
        <circle cx="60" cy="66" r="38" fill="#ffb84d" />
        <circle
          cx="60"
          cy="66"
          r="38"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="3"
        />
        <circle cx="47" cy="60" r="7" fill="#fff" />
        <circle cx="73" cy="60" r="7" fill="#fff" />
        <circle cx="48.5" cy="61" r="3.2" fill="#3d3226" />
        <circle cx="74.5" cy="61" r="3.2" fill="#3d3226" />
        <circle cx="36" cy="74" r="5" fill="rgba(224,122,106,0.32)" />
        <circle cx="84" cy="74" r="5" fill="rgba(224,122,106,0.32)" />
        {mouths[mood]}
        <path
          d="m60 88 2.2 4.5 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L60 88Z"
          fill="#fff"
          opacity="0.9"
        />
      </svg>
    </div>
  );
}
