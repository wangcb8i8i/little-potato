import { useEffect, useState } from 'react';
import { warmAudio, type WarmProgress } from './offline';

/**
 * 语音还没下完时露一条：A5 允许预热期断网缺声，但孩子得知道"是在等它"，
 * 否则会以为坏了。下完即消失，不长期占位置。
 */
export function WarmPill() {
  const [progress, setProgress] = useState<WarmProgress | null>(null);

  useEffect(() => warmAudio(setProgress), []);

  if (!progress || progress.total === 0 || progress.done >= progress.total) return null;

  const percent = Math.round((progress.done / progress.total) * 100);
  return (
    <div className="warm" role="status" aria-live="polite">
      <span className="warm__text">语音准备 {percent}%</span>
      <span className="warm__bar">
        <span className="warm__fill" style={{ width: `${percent}%` }} />
      </span>
    </div>
  );
}
