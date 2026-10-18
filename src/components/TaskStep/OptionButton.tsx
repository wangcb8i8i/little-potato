import { Icon } from '@/components/Icon/Icon';
import type { Option } from '@/types';

type Props = {
  option: Option;
  onClick: () => void;
};

export function OptionButton({ option, onClick }: Props) {
  return (
    <button type="button" className="option-card" onClick={onClick}>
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
