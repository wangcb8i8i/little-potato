import { useEffect, useReducer, useRef } from 'react';
import type { MicroTask, Settings } from '@/types';
import { createInitialState, taskReducer } from '@/engine/taskMachine';
import { markSessionTaskDone, shouldWarn } from '@/engine/session';
import { speak } from '@/speech/tts';
import { IntroScreen } from './IntroScreen';
import { StepScreen } from './StepScreen';
import { FeedbackPanel } from './FeedbackPanel';
import { CompleteScreen } from './CompleteScreen';
import { RewardScreen } from './RewardScreen';

type Props = {
  task: MicroTask;
  settings: Settings;
  onFinish: (task: MicroTask) => void;
  onHome: () => void;
};

export function TaskRunner({ task, settings, onFinish, onHome }: Props) {
  const [state, dispatch] = useReducer(taskReducer, task, createInitialState);
  const finishedRef = useRef(false);
  const lastSpokenRef = useRef('');
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    dispatch({ type: 'START' });
  }, []);

  const step = state.task.steps[state.stepIndex];

  useEffect(() => {
    const key = `${state.phase}:${state.stepIndex}:${state.retryCount}`;
    if (lastSpokenRef.current === key) return;
    lastSpokenRef.current = key;

    if (state.phase === 'intro') {
      speak(task.intro, settings);
    } else if (state.phase === 'step') {
      speak(step.prompt, settings);
    } else if (state.phase === 'feedback-correct') {
      speak(step.feedbackCorrect, settings);
    } else if (state.phase === 'feedback-retry') {
      speak(step.feedbackRetry, settings);
    } else if (state.phase === 'complete') {
      speak('今天准备好了一点。', settings);
    }
  }, [state.phase, state.stepIndex, state.retryCount, step, task.intro, settings]);

  useEffect(() => {
    if (state.phase !== 'complete' || finishedRef.current) return;
    finishedRef.current = true;
    markSessionTaskDone();
    onFinishRef.current(state.task);
  }, [state.phase, state.task]);

  if (state.phase === 'idle' || state.phase === 'intro') {
    return (
      <IntroScreen
        task={task}
        onReady={() => dispatch({ type: 'READY' })}
      />
    );
  }

  if (state.phase === 'step') {
    return (
      <StepScreen
        task={task}
        step={step}
        stepIndex={state.stepIndex}
        onSelect={(optionId) =>
          dispatch({
            type:
              optionId === step.correctOptionId
                ? 'SELECT_CORRECT'
                : 'SELECT_WRONG',
          })
        }
      />
    );
  }

  if (state.phase === 'feedback-correct') {
    return (
      <FeedbackPanel
        mood="happy"
        text={step.feedbackCorrect}
        rewardLabel={`${task.reward.name} +1`}
        buttonLabel="继续"
        onNext={() => dispatch({ type: 'NEXT' })}
      />
    );
  }

  if (state.phase === 'feedback-retry') {
    return (
      <FeedbackPanel
        mood="encouraging"
        text={step.feedbackRetry}
        buttonLabel="再试一次"
        onNext={() => dispatch({ type: 'RETRY' })}
      />
    );
  }

  if (state.phase === 'complete') {
    return (
      <CompleteScreen
        warn={shouldWarn()}
        onFinish={() => dispatch({ type: 'FINISH' })}
      />
    );
  }

  return (
    <RewardScreen
      reward={task.reward}
      collected={state.phase === 'done'}
      onCollect={() => dispatch({ type: 'COLLECT' })}
      onHome={onHome}
    />
  );
}
