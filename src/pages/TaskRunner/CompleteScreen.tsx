import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/Icon/Icon';
import type { MicroTask } from '@/types';

type Props = {
  task: MicroTask;
  note?: string;
  onHome: () => void;
};

export function CompleteScreen({ task, note, onHome }: Props) {
  return (
    <div className="screen complete-screen">
      <Buddy mood="happy" size={140} />
      <p className="subhead">你自己把《{task.title}》做完了。</p>
      {note && <p className="note">{note}</p>}
      <div className="reward-sticker">
        <Icon name={task.reward.icon} size={56} />
        <span>{task.reward.name}</span>
      </div>
      <Button onClick={onHome}>继续</Button>
    </div>
  );
}
