import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { Icon } from '@/components/Icon/Icon';
import { representativeIcon } from '@/content/queue';
import type { MicroTask } from '@/types';

type Props = {
  completedCount: number;
  tasks: MicroTask[];
  onHome: () => void;
};

export function FinishScreen({ completedCount, tasks, onHome }: Props) {
  return (
    <div className="screen finish-screen">
      <Buddy mood="happy" size={170} />
      <h1 className="headline">今天的事都做完了。</h1>
      <p className="subhead">这一页填满了。</p>
      <div className="finish-stickers">
        {tasks.map((task) => (
          <span className="finish-sticker" key={task.id}>
            <Icon name={representativeIcon(task)} size={44} />
          </span>
        ))}
      </div>
      <p className="note">今天完成 {completedCount} 件</p>
      <Button onClick={onHome}>明天再见</Button>
    </div>
  );
}
