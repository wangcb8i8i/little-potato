import { Button } from '@/components/common/Button';
import { RewardPanel } from '@/components/Reward/RewardPanel';
import type { Reward } from '@/types';

type Props = {
  reward: Reward;
  collected: boolean;
  onCollect: () => void;
  onHome: () => void;
};

export function RewardScreen({
  reward,
  collected,
  onCollect,
  onHome,
}: Props) {
  return (
    <div className="screen">
      <RewardPanel reward={reward} />
      <p className="subhead">收下这枚小勇士贴纸。</p>
      {collected ? (
        <Button onClick={onHome}>回到首页</Button>
      ) : (
        <Button className="pulse" onClick={onCollect}>
          收下贴纸
        </Button>
      )}
    </div>
  );
}
