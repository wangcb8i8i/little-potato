import { useEffect, useReducer, useRef } from 'react';
import type { MicroTask, Settings } from '@/types';
import { createInitialState, taskReducer } from '@/engine/taskMachine';
import { speak } from '@/speech/tts';
import { playSfx } from '@/sound/sfx';
import { IntroScreen } from './IntroScreen';
import { StepScreen } from './StepScreen';
import { CompleteScreen } from './CompleteScreen';

export type TaskResult = {
  /** 全程没求助、且每一步都第一次点对 */
  independent: boolean;
  helps: number;
};

type Props = {
  task: MicroTask;
  level: number;
  settings: Settings;
  onFinish: (task: MicroTask, result: TaskResult) => void;
  onHome: () => void;
};

const STRUGGLE_NOTE = '这个先放到明天，我们再把它做熟一点。';

export function TaskRunner({
  task,
  level,
  settings,
  onFinish,
  onHome,
}: Props) {
  const [state, dispatch] = useReducer(
    taskReducer,
    { task, level },
    (init) => createInitialState(init.task, init.level)
  );
  const finishedRef = useRef(false);
  const lastSpokenRef = useRef('');
  const lastSoundRef = useRef('');
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  useEffect(() => {
    dispatch({ type: 'START' });
  }, []);

  const step = state.steps[state.stepIndex];
  const flashMs = step?.visualFlashSeconds ? step.visualFlashSeconds * 1000 : 0;
  const scaffold = state.wrongIds.length >= 2;

  useEffect(() => {
    const key = `${state.phase}:${state.stepIndex}:${state.wrongIds.length}:${state.helpCount}:${state.solved}`;
    if (lastSpokenRef.current === key) return;
    lastSpokenRef.current = key;

    let text = '';
    if (state.phase === 'intro') text = task.intro;
    else if (state.phase === 'step') {
      if (state.solved) text = step.feedbackCorrect;
      else if (state.wrongIds.length > 0) text = step.feedbackRetry;
      else text = step.prompt;
    } else if (state.phase === 'complete') text = '今天准备好了一点。';
    if (!text) return;

    const delay = state.phase === 'step' && !state.solved && state.wrongIds.length === 0
      ? flashMs
      : 0;
    const timer = window.setTimeout(() => speak(text, settings), delay);
    return () => window.clearTimeout(timer);
  }, [
    state.phase,
    state.stepIndex,
    state.wrongIds.length,
    state.helpCount,
    state.solved,
    step,
    task.intro,
    settings,
    flashMs,
  ]);

  useEffect(() => {
    if (state.phase !== 'step') return;
    if (state.solved) {
      if (lastSoundRef.current === `ok:${state.stepIndex}`) return;
      lastSoundRef.current = `ok:${state.stepIndex}`;
      playSfx('correct', settings);
    } else if (state.wrongIds.length > 0) {
      const key = `no:${state.stepIndex}:${state.wrongIds.length}`;
      if (lastSoundRef.current === key) return;
      lastSoundRef.current = key;
      playSfx('retry', settings);
    }
  }, [state.phase, state.solved, state.wrongIds.length, state.stepIndex, settings]);

  useEffect(() => {
    if (state.phase !== 'complete' || finishedRef.current) return;
    finishedRef.current = true;
    playSfx('task', settings);
    onFinishRef.current(state.task, {
      independent: state.helpCount === 0 && state.retryCount === 0,
      helps: state.helpCount,
    });
  }, [state.phase, state.task, state.helpCount, state.retryCount, settings]);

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
        step={step}
        stepIndex={state.stepIndex}
        stepTotal={state.steps.length}
        wrongIds={state.wrongIds}
        solved={state.solved}
        scaffold={scaffold}
        input={state.input}
        onReplay={() => dispatch({ type: 'HELP' })}
        onSelect={(optionId) => dispatch({ type: 'SELECT', optionId })}
        onPlace={(cardId, binId) => dispatch({ type: 'PLACE', cardId, binId })}
        onPick={(cardId) => dispatch({ type: 'PICK', cardId })}
        onPair={(leftId, rightId) => dispatch({ type: 'PAIR', leftId, rightId })}
        onNext={() => dispatch({ type: 'NEXT' })}
      />
    );
  }

  const struggled = state.retryCount >= 2 || state.helpCount >= 2;
  return (
    <CompleteScreen
      task={task}
      note={struggled ? STRUGGLE_NOTE : undefined}
      onHome={onHome}
    />
  );
}
