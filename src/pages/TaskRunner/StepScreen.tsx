import { Icon } from '@/components/Icon/Icon';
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
      {step.visual && (
        <div className="visual-groups">
          {step.visual.map((group, groupIndex) => (
            <div className="visual-group" key={groupIndex}>
              <div className="visual-icons">
                {Array.from({ length: group.count }).map((_, iconIndex) => (
                  <Icon
                    key={iconIndex}
                    name={group.icon}
                    size={group.count > 5 ? 28 : 36}
                  />
                ))}
              </div>
              {group.label && (
                <span className="visual-label">{group.label}</span>
              )}
            </div>
          ))}
        </div>
      )}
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
