import type { AbilityStat } from '@/types';

type Props = {
  stat: AbilityStat;
};

export function AbilityProgress({ stat }: Props) {
  const ratio = stat.total === 0 ? 0 : stat.completed / stat.total;

  return (
    <div className="ability-row">
      <span className="ability-label">{stat.label}</span>
      <div className="ability-track" aria-hidden="true">
        <div
          className="ability-fill"
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>
      <span className="ability-count">
        {stat.completed}/{stat.total}
      </span>
    </div>
  );
}
