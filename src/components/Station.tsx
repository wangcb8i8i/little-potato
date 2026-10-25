import type { Block } from '@/learn/types';

const LABEL: Record<Block, string> = {
  math: '口算',
  pinyin: '拼音',
  char: '识字',
};

function Icon({ block }: { block: Block }) {
  return (
    <svg viewBox="0 0 32 32" className="station__icon" aria-hidden>
      {block === 'math' && (
        <g>
          <rect x="4.5" y="4.5" width="9" height="9" rx="2" />
          <rect x="18.5" y="4.5" width="9" height="9" rx="2" />
          <rect x="4.5" y="18.5" width="9" height="9" rx="2" />
          <rect x="18.5" y="18.5" width="9" height="9" rx="2" />
        </g>
      )}
      {block === 'pinyin' && <path d="M4 27C12 26 22 18 28 5" />}
      {block === 'char' && (
        <g>
          <rect x="5" y="4" width="22" height="24" rx="4" />
          <path d="M11 14h10" />
        </g>
      )}
    </svg>
  );
}

/**
 * 站牌：三科的分界。孩子不认字，所以标记只靠图形和点数，名字只作家长可见的小字。
 * 它同时替掉「报段名」那句语音：报完站名直接读第一题，不用再抢音频。
 */
export function StationCard({
  block,
  count,
  first,
  onGo,
}: {
  block: Block;
  count: number;
  /** 第一次课的第一站：小豆先说自己的名字 */
  first: boolean;
  onGo: () => void;
}) {
  return (
    <button type="button" className="station" onClick={onGo} aria-label={LABEL[block]}>
      <span className="station__panel">
        <Icon block={block} />
        <span className="station__dots" aria-hidden>
          {Array.from({ length: count }).map((_, i) => (
            <i key={i} />
          ))}
        </span>
        <span className="station__label">
          {first ? '先做这个' : '接下来'} · {LABEL[block]}
        </span>
      </span>
    </button>
  );
}
