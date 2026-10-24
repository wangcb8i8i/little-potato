import { useEffect, useRef } from 'react';
import { groupById, sessionAt } from '@/learn/content';
import type { weekProgress } from '@/learn/state';
import { cnNumber } from '@/speech/numbers';
import { playOrSpeak } from '@/speech/clips';
import { Bean } from '@/components/Bean';
import { HouseGlyph } from '@/components/Glyph';

type Props = {
  sessionNo: number;
  /** 做题时点亮的那几个字：与收集槽同物，不是另一套统计 */
  collected?: string[];
  week: ReturnType<typeof weekProgress>;
  voiceUri: string | null;
  muted: boolean;
  onHome: () => void;
};

export function DonePage({ sessionNo, collected, week, voiceUri, muted, onHome }: Props) {
  const row = sessionAt(sessionNo);
  const chars = collected?.length ? collected : row.newGroups.flatMap((id) => groupById.get(id)?.chars ?? []);

  /** 收尾那句话只说「这周」和「还差几次」，不说分数、不说对错 */
  const line = week.met
    ? week.streak >= 2
      ? `第${cnNumber(sessionNo)}次做完啦。这周够了，已经连着${cnNumber(week.streak)}周`
      : `第${cnNumber(sessionNo)}次做完啦。这周够了`
    : `做完了。这周还差${cnNumber(week.target - week.done)}次`;

  const spoken = useRef(false);
  useEffect(() => {
    if (spoken.current) return;
    spoken.current = true;
    playOrSpeak(line, { voiceUri, muted, rate: 0.9 });
  }, [line, voiceUri, muted]);

  return (
    <div className="done">
      <button
        type="button"
        className="done__bean"
        onClick={() => playOrSpeak(line, { voiceUri, muted, rate: 0.9 })}
        aria-label="小豆"
      >
        <Bean mood="happy" />
      </button>

      <p className="done__chars" aria-label="今天认识的字">
        {chars.map((ch) => (
          <span key={ch}>{ch}</span>
        ))}
      </p>

      <div className="done__week week-bar" aria-label="这周的次数">
        {Array.from({ length: week.target }).map((_, i) => (
          <i
            key={i}
            className={i < week.done ? (i === week.done - 1 ? 'is-done is-new' : 'is-done') : ''}
          />
        ))}
      </div>
      <p className="done__meta">{week.met ? '这周够了' : `这周还差 ${week.target - week.done} 次`}</p>

      <button type="button" className="done__button" onClick={onHome} aria-label="回家">
        <HouseGlyph size={52} />
      </button>
      <p className="done__small">
        第 {sessionNo} 次 · 今天认识了 {chars.length} 个新字
      </p>
    </div>
  );
}
