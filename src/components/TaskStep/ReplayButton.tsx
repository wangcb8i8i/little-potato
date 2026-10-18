import { Icon } from '@/components/Icon/Icon';

type Props = {
  onReplay: () => void;
};

export function ReplayButton({ onReplay }: Props) {
  return (
    <button
      type="button"
      className="btn btn--secondary replay-button"
      onClick={onReplay}
      aria-label="再听一遍"
    >
      <Icon name="sound-on" size={26} />
      <span>再听一遍</span>
    </button>
  );
}
