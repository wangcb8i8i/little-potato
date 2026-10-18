import { Icon } from '@/components/Icon/Icon';
import type { Reward } from '@/types';

type Props = {
  reward: Reward;
};

export function RewardPanel({ reward }: Props) {
  return (
    <div className="reward-card">
      <span className="reward-card__icon">
        <Icon name={reward.icon} size={64} />
      </span>
      <span className="reward-card__name">{reward.name}</span>
    </div>
  );
}
