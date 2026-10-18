import { Icon } from '@/components/Icon/Icon';

type Props = {
  muted: boolean;
  onToggle: () => void;
};

export function MuteToggle({ muted, onToggle }: Props) {
  return (
    <button
      type="button"
      className="icon-button"
      onClick={onToggle}
      aria-label={muted ? '打开声音' : '关闭声音'}
      aria-pressed={muted}
    >
      <Icon name={muted ? 'sound-off' : 'sound-on'} size={26} />
    </button>
  );
}
