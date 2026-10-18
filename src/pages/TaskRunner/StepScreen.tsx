import { OptionButton } from '@/components/TaskStep/OptionButton';
import type { MicroTask, TaskStep } from '@/types';

type Props = {
  task: MicroTask;
  step: TaskStep;
  stepIndex: number;
  onSelect: (optionId: string) => void;
};

export function StepScreen({ task, step, stepIndex, onSelect }: Props) {
  return (
    <div className="screen">
      <p className="step-note">
        第 {stepIndex + 1} / {task.steps.length} 步
      </p>
      <h1 className="headline">{step.prompt}</h1>
      <div className="options-grid">
        {step.options.map((option) => (
          <OptionButton
            key={option.id}
            option={option}
            onClick={() => onSelect(option.id)}
          />
        ))}
      </div>
    </div>
  );
}
