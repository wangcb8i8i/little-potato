import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';

type Props = {
  completedToday: number;
  onHome: () => void;
};

export function SessionWrapUp({ completedToday, onHome }: Props) {
  return (
    <div className="screen">
      <Buddy mood="happy" size={150} />
      <p className="subhead">今天准备到这里。</p>
      <p className="subhead">明天再见。</p>
      <p className="note">今天完成 {completedToday} 个任务</p>
      <Button onClick={onHome}>回首页</Button>
    </div>
  );
}
