import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon/Icon';
import { OptionButton } from '@/components/TaskStep/OptionButton';
import { ReplayButton } from '@/components/TaskStep/ReplayButton';
import type { TaskStep } from '@/types';

type Props = {
  step: TaskStep;
  stepIndex: number;
  stepTotal: number;
  wrongIds: string[];
  solved: boolean;
  scaffold: boolean;
  onSelect: (optionId: string) => void;
  onNext: () => void;
  onReplay: () => void;
};

export function StepScreen({
  step,
  stepIndex,
  stepTotal,
  wrongIds,
  solved,
  scaffold,
  onSelect,
  onNext,
  onReplay,
}: Props) {
  const [visualHidden, setVisualHidden] = useState(false);
  const flashSeconds = step.visualFlashSeconds;
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!flashSeconds) {
      setVisualHidden(false);
      return;
    }
    setVisualHidden(false);
    const timer = window.setTimeout(
      () => setVisualHidden(true),
      flashSeconds * 1000
    );
    return () => window.clearTimeout(timer);
  }, [step.id, flashSeconds]);

  const hiddenForFlash = Boolean(flashSeconds) && visualHidden;

  return (
    <div className="screen">
      <p className="step-note">
        第 {stepIndex + 1} / {stepTotal} 步
      </p>

      <div className="step-prompt">
        <h1 className="headline">{step.prompt}</h1>
        <ReplayButton onReplay={onReplay} />
      </div>

      {step.visual && (
        <div
          className={`visual-slot${hiddenForFlash ? ' visual-slot--empty' : ''}`}
        >
          {!hiddenForFlash &&
            step.visual.map((group, groupIndex) => (
              <div className="visual-group" key={groupIndex}>
                <div className="visual-icons">
                  {Array.from({ length: group.count }).map((_, iconIndex) => (
                    <Icon
                      key={iconIndex}
                      name={group.icon}
                      size={group.count > 5 ? 30 : 40}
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
        {step.options.map((option) => {
          const isWrong = wrongIds.includes(option.id);
          const isSolved = solved && option.id === step.correctOptionId;
          const isHint = scaffold && !solved && option.id === step.correctOptionId;
          const locked = solved || isWrong;
          return (
            <OptionButton
              key={option.id}
              option={option}
              disabled={locked}
              variant={
                isSolved ? 'solved' : isHint ? 'hint' : isWrong ? 'wrong' : 'plain'
              }
              onClick={() => onSelect(option.id)}
            />
          );
        })}
      </div>

      <div className="step-feedback" ref={feedbackRef}>
        {solved ? (
          <>
            <p className="step-feedback__text">{step.feedbackCorrect}</p>
            <button
              type="button"
              className="btn btn--primary"
              onClick={onNext}
            >
              继续
            </button>
          </>
        ) : wrongIds.length > 0 ? (
          <p className="step-feedback__text">{step.feedbackRetry}</p>
        ) : null}
      </div>
    </div>
  );
}
