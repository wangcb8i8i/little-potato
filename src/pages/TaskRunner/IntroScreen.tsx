import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import type { MicroTask } from '@/types';

type Props = {
  task: MicroTask;
  onReady: () => void;
};

export function IntroScreen({ task, onReady }: Props) {
  return (
    <div className="screen">
      <Buddy mood="happy" size={150} />
      <p className="subhead">{task.intro}</p>
      <Button className="pulse" onClick={onReady}>
        我准备好了
      </Button>
    </div>
  );
}
