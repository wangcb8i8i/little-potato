import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';

type Props = {
  onFinish: () => void;
};

export function CompleteScreen({ onFinish }: Props) {
  return (
    <div className="screen">
      <Buddy mood="happy" size={150} />
      <p className="subhead">今天准备好了一点。</p>
      <Button className="pulse" onClick={onFinish}>
        领取贴纸
      </Button>
    </div>
  );
}
