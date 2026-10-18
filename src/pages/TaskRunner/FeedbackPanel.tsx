import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import type { BuddyMood } from '@/types';

type Props = {
  mood: BuddyMood;
  text: string;
  rewardLabel?: string;
  buttonLabel: string;
  onNext: () => void;
};

export function FeedbackPanel({
  mood,
  text,
  rewardLabel,
  buttonLabel,
  onNext,
}: Props) {
  return (
    <div className="screen">
      <Buddy mood={mood} size={140} />
      <p className="subhead">{text}</p>
      {rewardLabel && <p className="reward-chip">{rewardLabel}</p>}
      <Button onClick={onNext}>{buttonLabel}</Button>
    </div>
  );
}
