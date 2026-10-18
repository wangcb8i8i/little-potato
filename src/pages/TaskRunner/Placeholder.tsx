import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';

type Props = {
  onBack: () => void;
};

export function TaskPlaceholder({ onBack }: Props) {
  return (
    <div className="screen">
      <Buddy mood="neutral" size={130} />
      <p className="subhead">这里以后会是你的小任务。</p>
      <Button variant="secondary" onClick={onBack}>
        回到首页
      </Button>
    </div>
  );
}
