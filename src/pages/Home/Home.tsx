import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { MuteToggle } from '@/components/common/MuteToggle';

type Props = {
  name: string;
  muted: boolean;
  todayCompleted: number;
  remaining: number;
  hasNext: boolean;
  onToggleMute: () => void;
  onStartTask: () => void;
  onOpenParent: () => void;
};

export function Home({
  name,
  muted,
  todayCompleted,
  remaining,
  hasNext,
  onToggleMute,
  onStartTask,
  onOpenParent,
}: Props) {
  const headline = !hasNext
    ? '今天的任务都完成啦。'
    : todayCompleted > 0
      ? '今天已经准备了一点，还要再来一个吗？'
      : '今天有一件小事，你愿意来试试吗？';

  const buttonLabel = !hasNext
    ? '今天到这里'
    : todayCompleted > 0
      ? '再来一个'
      : '开始准备';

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
        <h1 className="headline">{headline}</h1>
        <p className="note">给 {name} 的小任务</p>
        <Button
          className={hasNext ? 'pulse' : undefined}
          onClick={hasNext ? onStartTask : undefined}
          disabled={!hasNext}
        >
          {buttonLabel}
        </Button>
        <p className="note">
          今天 {todayCompleted} 个 · 还剩 {remaining} 个
        </p>
      </div>
    </>
  );
}
