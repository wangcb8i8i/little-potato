import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon/Icon';
import { OptionButton } from '@/components/TaskStep/OptionButton';
import { ClassifyStep } from '@/components/TaskStep/ClassifyStep';
import { OrderStep } from '@/components/TaskStep/OrderStep';
import { PairStep } from '@/components/TaskStep/PairStep';
import { ReplayButton } from '@/components/TaskStep/ReplayButton';
import type { StepInput } from '@/engine/taskMachine';
import type { TaskStep } from '@/types';
import { isChoiceStep } from '@/types';

type Props = {
  step: TaskStep;
  stepIndex: number;
  stepTotal: number;
  wrongIds: string[];
  solved: boolean;
  scaffold: boolean;
  input: StepInput;
  onSelect: (optionId: string) => void;
  onPlace: (cardId: string, binId: string) => void;
  onPick: (cardId: string) => void;
  onPair: (leftId: string, rightId: string) => void;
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
  input,
  onSelect,
  onPlace,
  onPick,
  onPair,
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

  let answerArea = null;
  if (isChoiceStep(step)) {
    answerArea = (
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
    );
  } else if (step.kind === 'classify') {
    answerArea = (
      <ClassifyStep
        step={step}
        placements={input.placements}
        wrongIds={wrongIds}
        scaffold={scaffold}
        solved={solved}
        onPlace={onPlace}
      />
    );
  } else if (step.kind === 'order') {
    answerArea = (
      <OrderStep
        step={step}
        order={input.order}
        wrongIds={wrongIds}
        scaffold={scaffold}
        solved={solved}
        onPick={onPick}
      />
    );
  } else {
    answerArea = (
      <PairStep
        step={step}
        pairs={input.pairs}
        scaffold={scaffold}
        solved={solved}
        onPair={onPair}
      />
    );
  }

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

      {answerArea}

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
