import { useEffect, useRef } from 'react';
import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { MuteToggle } from '@/components/common/MuteToggle';
import { Icon } from '@/components/Icon/Icon';
import { TodayPage } from '@/components/TodayPlan/TodayPage';
import { speak } from '@/speech/tts';
import type { MicroTask, Settings, TodayPlan } from '@/types';

type Props = {
  name: string;
  plan: TodayPlan;
  tasks: MicroTask[];
  settings: Settings;
  stickerCount: number;
  onToggleMute: () => void;
  onPlay: (taskId: string) => void;
  onChoose: (taskId: string) => void;
  onWrapUp: () => void;
  onOpenParent: () => void;
  onOpenAlbum: () => void;
};

function headlineFor(plan: TodayPlan): string {
  if (plan.mode === 'free') return '想重温哪一件？';
  const slots =
    (plan.familiarTaskId ? 1 : 0) +
    (plan.newTaskId ? 1 : 0) +
    (plan.chosenTaskId || plan.choices.length ? 1 : 0);
  if (slots <= 1) return '今天有一件事';
  return `今天有${['', '一', '两', '三'][slots] ?? slots}件事`;
}

export function Home({
  name,
  plan,
  tasks,
  settings,
  stickerCount,
  onToggleMute,
  onPlay,
  onChoose,
  onWrapUp,
  onOpenParent,
  onOpenAlbum,
}: Props) {
  const spokenRef = useRef('');

  useEffect(() => {
    const key = `${plan.date}:${plan.mode}`;
    if (spokenRef.current === key) return;
    spokenRef.current = key;
    const text =
      plan.mode === 'free'
        ? '今天的事都做完了。想重温哪一件？'
        : `你好，${name}。${headlineFor(plan)}，挑一件开始吧。`;
    const timer = window.setTimeout(() => speak(text, settings), 400);
    return () => window.clearTimeout(timer);
  }, [plan, name, settings]);

  return (
    <>
      <div className="top-bar">
        <MuteToggle muted={settings.muted} onToggle={onToggleMute} />
        <div className="top-bar__right">
          <button
            type="button"
            className="album-entry"
            onClick={onOpenAlbum}
            aria-label="贴纸册"
          >
            <Icon name="sticker" size={24} />
            <span>{stickerCount}</span>
          </button>
          <Button variant="ghost" onClick={onOpenParent}>
            家长入口
          </Button>
        </div>
      </div>

      <div className="screen">
        <Buddy mood="happy" size={120} />
        <h1 className="headline">{headlineFor(plan)}</h1>
        <TodayPage
          plan={plan}
          tasks={tasks}
          onPlay={onPlay}
          onChoose={onChoose}
          onWrapUp={onWrapUp}
        />
      </div>
    </>
  );
}
