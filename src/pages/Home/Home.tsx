import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { MuteToggle } from '@/components/common/MuteToggle';

type Props = {
  name: string;
  muted: boolean;
  completedToday: boolean;
  onToggleMute: () => void;
  onStartTask: () => void;
  onOpenParent: () => void;
};

export function Home({
  name,
  muted,
  completedToday,
  onToggleMute,
  onStartTask,
  onOpenParent,
}: Props) {
  return (
    <>
      <div className="top-bar">
        <MuteToggle muted={muted} onToggle={onToggleMute} />
        <Button variant="ghost" onClick={onOpenParent}>
          家长入口
        </Button>
      </div>
      <div className="screen">
        <Buddy mood="happy" size={160} />
        <h1 className="headline">
          {completedToday
            ? '今天的小任务完成啦。'
            : '今天有一件小事，你愿意来试试吗？'}
        </h1>
        <p className="note">
          {completedToday
            ? `给 ${name} 的小贴纸已经收好`
            : `给 ${name} 的小任务`}
        </p>
        <Button className="pulse" onClick={onStartTask}>
          {completedToday ? '再来一次' : '开始准备'}
        </Button>
      </div>
    </>
  );
}
