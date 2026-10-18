import library from '@/content/feedback-library.json';
import type { AbilityTag, StatsSummary } from '@/types';

type Tier = 'low' | 'mid' | 'high';

type Rule = {
  id: string;
  dimension: AbilityTag;
  tier: Tier;
  text: string;
};

const rules = library.rules as Rule[];

function tierOf(ratio: number): Tier {
  if (ratio < 0.34) return 'low';
  if (ratio < 0.67) return 'mid';
  return 'high';
}

export function getEncouragement(stats: StatsSummary): string {
  const candidates = stats.abilities.filter((ability) => ability.total > 0);
  if (candidates.length === 0) return library.fallback;

  const lowest = candidates.reduce((min, item) =>
    item.completed / item.total < min.completed / min.total ? item : min
  );
  const tier = tierOf(lowest.completed / lowest.total);

  return (
    rules.find(
      (rule) => rule.dimension === lowest.tag && rule.tier === tier
    )?.text ?? library.fallback
  );
}
