import { Icon } from '@/components/Icon/Icon';
import { representativeIcon } from '@/content/queue';
import type { MicroTask } from '@/types';

type Props = {
  choices: MicroTask[];
  onChoose: (taskId: string) => void;
  onCancel: () => void;
};

export function ChoiceSheet({ choices, onChoose, onCancel }: Props) {
  return (
    <div className="choice-sheet" onClick={onCancel}>
      <div className="choice-sheet__panel" onClick={(event) => event.stopPropagation()}>
        <h2 className="choice-sheet__title">你想做哪一件？</h2>
        <div className="choice-sheet__grid">
          {choices.map((task) => (
            <button
              type="button"
              key={task.id}
              className="choice-sheet__item"
              onClick={() => onChoose(task.id)}
            >
              <Icon name={representativeIcon(task)} size={36} />
              <span>{task.title}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          再想想
        </button>
      </div>
    </div>
  );
}
