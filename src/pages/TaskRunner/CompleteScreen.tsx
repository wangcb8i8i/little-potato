import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';

type Props = {
  warn: boolean;
  onFinish: () => void;
};

export function CompleteScreen({ warn, onFinish }: Props) {
  return (
    <div className="screen">
      <Buddy mood="happy" size={150} />
      <p className="subhead">今天准备好了一点。</p>
      {warn && (
        <p className="subhead">今天准备得差不多了，回去休息一下吧。</p>
      )}
      <Button className="pulse" onClick={onFinish}>
        {warn ? '今天到这里' : '领取贴纸'}
      </Button>
    </div>
  );
}
