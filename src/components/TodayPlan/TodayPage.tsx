import { useState } from 'react';
import { representativeIcon } from '@/content/queue';
import type { MicroTask, TodayPlan } from '@/types';
import { ChoiceSheet } from './ChoiceSheet';
import { TodayCard } from './TodayCard';

type Props = {
  plan: TodayPlan;
  tasks: MicroTask[];
  onPlay: (taskId: string) => void;
  onChoose: (taskId: string) => void;
  onWrapUp: () => void;
};

export function TodayPage({ plan, tasks, onPlay, onChoose, onWrapUp }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const isDone = (taskId: string) => plan.completed.includes(taskId);

  const familiar = plan.familiarTaskId ? byId.get(plan.familiarTaskId) : undefined;
  const fresh = plan.newTaskId ? byId.get(plan.newTaskId) : undefined;
  const chosen = plan.chosenTaskId ? byId.get(plan.chosenTaskId) : undefined;
  const choices = plan.choices
    .map((id) => byId.get(id))
    .filter((task): task is MicroTask => Boolean(task));
  const review = plan.mode === 'free' ? choices : [];

  const totalCards =
    (familiar ? 1 : 0) +
    (fresh ? 1 : 0) +
    (plan.mode === 'free' ? review.length : chosen || choices.length ? 1 : 0);
  const cardTaskIds = new Set(
    [familiar?.id, fresh?.id, chosen?.id, ...review.map((task) => task.id)].filter(
      (id): id is string => Boolean(id)
    )
  );
  const completedCards = plan.completed.filter((id) => cardTaskIds.has(id)).length;
  const dayComplete = totalCards > 0 && completedCards >= totalCards;

  return (
    <div className="today-page">
      <div className="today-cards">
        {familiar && (
          <TodayCard
            kind="familiar"
            task={familiar}
            icon={representativeIcon(familiar)}
            done={isDone(familiar.id)}
            onOpen={() => onPlay(familiar.id)}
          />
        )}
        {fresh && (
          <TodayCard
            kind="new"
            task={fresh}
            icon={representativeIcon(fresh)}
            done={isDone(fresh.id)}
            onOpen={() => onPlay(fresh.id)}
          />
        )}
        {plan.mode !== 'free' && chosen && (
          <TodayCard
            kind="chosen"
            task={chosen}
            icon={representativeIcon(chosen)}
            done={isDone(chosen.id)}
            onOpen={() => onPlay(chosen.id)}
          />
        )}
        {plan.mode !== 'free' && !chosen && choices.length > 0 && (
          <TodayCard
            kind="chosen"
            done={false}
            pending
            previewIcons={choices.map(representativeIcon)}
            onOpen={() => setSheetOpen(true)}
          />
        )}
        {review.map((task) => (
          <TodayCard
            key={`review-${task.id}`}
            kind="review"
            task={task}
            icon={representativeIcon(task)}
            done={isDone(task.id)}
            onOpen={() => onPlay(task.id)}
          />
        ))}
      </div>

      <p className="today-count">
        {dayComplete
          ? '今天的事都做完了'
          : `今天 ${totalCards} 件 · 已完成 ${completedCards} 件`}
      </p>

      <button type="button" className="btn btn--ghost" onClick={onWrapUp}>
        今天先到这里
      </button>

      {sheetOpen && (
        <ChoiceSheet
          choices={choices}
          onCancel={() => setSheetOpen(false)}
          onChoose={(taskId) => {
            setSheetOpen(false);
            onChoose(taskId);
            onPlay(taskId);
          }}
        />
      )}
    </div>
  );
}
