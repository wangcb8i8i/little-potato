import { useEffect, useState } from 'react';
import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { MuteToggle } from '@/components/common/MuteToggle';
import { SessionWrapUp } from '@/components/common/SessionWrapUp';
import {
  closeSession,
  getSessionPhase,
  type SessionPhase,
} from '@/engine/session';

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
  const [phase, setPhase] = useState<SessionPhase>(() => getSessionPhase());
  const [wrapped, setWrapped] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhase(getSessionPhase());
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  if (wrapped) {
    return (
      <SessionWrapUp
        completedToday={todayCompleted}
        onHome={() => {
          closeSession();
          setPhase('free');
          setWrapped(false);
        }}
      />
    );
  }

  const closed = phase === 'closed';
  const wrapUp = phase === 'wrap-up';

  const headline = closed
    ? '今天准备到这里，明天再见。'
    : wrapUp
      ? '今天已经准备了很多，要休息一下吗？'
      : !hasNext
        ? '今天的任务都完成啦。'
        : todayCompleted > 0
          ? '今天已经准备了一点，还要再来一个吗？'
          : '今天有一件小事，你愿意来试试吗？';

  const primaryLabel =
    closed || !hasNext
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

        {wrapUp && hasNext ? (
          <div className="stack">
            <Button onClick={() => setWrapped(true)}>今天到这里</Button>
            <Button variant="secondary" onClick={onStartTask}>
              再来一个
            </Button>
          </div>
        ) : (
          <Button
            className={!closed && hasNext ? 'pulse' : undefined}
            onClick={
              closed || !hasNext ? () => setWrapped(true) : onStartTask
            }
          >
            {primaryLabel}
          </Button>
        )}

        <p className="note">
          今天 {todayCompleted} 个 · 还剩 {remaining} 个
        </p>
      </div>
    </>
  );
}
