import { Icon } from '@/components/Icon/Icon';
import type { Option } from '@/types';

type Props = {
  option: Option;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'plain' | 'wrong' | 'solved' | 'hint';
};

export function OptionButton({
  option,
  onClick,
  disabled = false,
  variant = 'plain',
}: Props) {
  const classes = ['option-card', `option-card--${variant}`]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      disabled={disabled}
    >
      {option.icon ? (
        <>
          <span className="option-card__icon">
            <Icon name={option.icon} size={48} />
          </span>
          <span className="option-card__label">{option.label}</span>
        </>
      ) : (
        <span className="option-card__text">{option.label}</span>
      )}
    </button>
  );
}
