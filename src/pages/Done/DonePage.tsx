import { groupById, sessionAt } from '@/learn/content';
import { Bean } from '@/components/Bean';
import { HouseGlyph } from '@/components/Glyph';

type Props = {
  sessionNo: number;
  /** 做题时点亮的那几个字：与收集槽同物，不是另一套统计 */
  collected?: string[];
  onHome: () => void;
};

export function DonePage({ sessionNo, collected, onHome }: Props) {
  const row = sessionAt(sessionNo);
  const chars = collected?.length ? collected : row.newGroups.flatMap((id) => groupById.get(id)?.chars ?? []);

  return (
    <div className="done">
      <div className="done__sticker">
        <Bean mood="happy" />
      </div>
      <p className="done__chars" aria-label="今天认识的字">
        {chars.map((ch) => (
          <span key={ch}>{ch}</span>
        ))}
      </p>
      <button type="button" className="done__button" onClick={onHome} aria-label="回家">
        <HouseGlyph size={56} />
      </button>
      <p className="done__meta">第 {sessionNo} 次 · 今天认识了 {chars.length} 个新字</p>
    </div>
  );
}
