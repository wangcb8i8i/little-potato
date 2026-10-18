import { Icon } from '@/components/Icon/Icon';
import type { IconName, MicroTask } from '@/types';

export type CardKind = 'familiar' | 'new' | 'chosen' | 'review';

type Props = {
  kind: CardKind;
  task?: MicroTask;
  icon?: IconName;
  done: boolean;
  pending?: boolean;
  previewIcons?: IconName[];
  onOpen: () => void;
};

const BADGES: Record<CardKind, string> = {
  familiar: '★',
  new: '✨',
  chosen: '?',
  review: '↺',
};

const LABELS: Record<CardKind, string> = {
  familiar: '我记得',
  new: '我试试',
  chosen: '我要这个',
  review: '再玩一次',
};

export function TodayCard({
  kind,
  task,
  icon,
  done,
  pending = false,
  previewIcons = [],
  onOpen,
}: Props) {
  const classes = [
    'today-card',
    `today-card--${kind}`,
    done ? 'today-card--done' : '',
    pending ? 'today-card--pending' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type="button" className={classes} onClick={onOpen} disabled={done}>
      <span className="today-card__badge">{done ? '✓' : BADGES[kind]}</span>
      {done ? (
        <span className="today-card__icon">
          <Icon name={icon ?? task?.reward.icon ?? 'star'} size={52} />
        </span>
      ) : pending ? (
        <span className="today-card__mini">
          {previewIcons.map((name, index) => (
            <Icon key={`${name}-${index}`} name={name} size={26} />
          ))}
        </span>
      ) : (
        <span className="today-card__icon">
          <Icon name={icon ?? task?.reward.icon ?? 'star'} size={52} />
        </span>
      )}
      <span className="today-card__label">
        {done ? '做完了' : LABELS[kind]}
      </span>
    </button>
  );
}
