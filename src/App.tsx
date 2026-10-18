import { useState } from 'react';
import type { AppView, MicroTask, Progress, Settings } from '@/types';
import {
  commitTaskResult,
  loadProgress,
  resetLearningProgress,
  saveProgress,
  todayKey,
} from '@/storage/progress';
import { speak, stopSpeaking } from '@/speech/tts';
import { getAllTasks, representativeIcon } from '@/content/queue';
import { units } from '@/content';
import { chosenTask, planFor } from '@/engine/todayPlan';
import { playSfx } from '@/sound/sfx';
import { ParentSetup } from '@/pages/Onboarding/ParentSetup';
import { ChildDemo } from '@/pages/Onboarding/ChildDemo';
import { Home } from '@/pages/Home/Home';
import { TaskRunner } from '@/pages/TaskRunner/TaskRunner';
import type { TaskResult } from '@/pages/TaskRunner/TaskRunner';
import { FinishScreen } from '@/pages/TaskRunner/FinishScreen';
import { ParentPage } from '@/pages/Parent/ParentPage';
import { StickerAlbum } from '@/components/Reward/StickerAlbum';
import { SessionWrapUp } from '@/components/common/SessionWrapUp';
import { PlanInspector } from '@/dev/PlanInspector';
import { forcedLevel } from '@/dev/forceLevel';
import { demoTask } from '@/dev/demoLaunch';

const library = getAllTasks();

const rewardOwner = new Map<string, MicroTask>(
  library.map((task) => [task.reward.id, task])
);

function withTodayPlan(progress: Progress): Progress {
  const today = todayKey();
  if (progress.todayPlan?.date === today) return progress;
  return { ...progress, todayPlan: planFor(progress, today, units) };
}

function collectedStickers(
  progress: Progress
): { id: string; name: string; icon: ReturnType<typeof representativeIcon> }[] {
  return progress.collectedRewardIds
    .map((id) => rewardOwner.get(id))
    .filter((task): task is MicroTask => Boolean(task))
    .map((task) => ({
      id: task.reward.id,
      name: task.reward.name,
      icon: representativeIcon(task),
    }));
}

export default function App() {
  const [progress, setProgress] = useState<Progress>(() => {
    const initial = withTodayPlan(loadProgress());
    saveProgress(initial);
    return initial;
  });
  const [demo] = useState(() => demoTask());
  const [showInspector] = useState(
    () =>
      import.meta.env.DEV &&
      new URLSearchParams(window.location.search).has('dev')
  );
  const [view, setView] = useState<AppView>(() =>
    demo ? 'task' : loadProgress().onboarded ? 'home' : 'onboarding-parent'
  );
  const [activeTask, setActiveTask] = useState<MicroTask | null>(demo);

  const today = todayKey();
  const plan = withTodayPlan(progress).todayPlan!;
  const stickers = collectedStickers(progress);

  function commit(next: Progress) {
    const settled = withTodayPlan(next);
    setProgress(settled);
    saveProgress(settled);
  }

  function planCardCount(): number {
    if (plan.mode === 'free') return plan.choices.length;
    return (
      (plan.familiarTaskId ? 1 : 0) +
      (plan.newTaskId ? 1 : 0) +
      (plan.chosenTaskId || plan.choices.length ? 1 : 0)
    );
  }

  const plannedTaskIds = new Set(
    [plan.familiarTaskId, plan.newTaskId, plan.chosenTaskId].filter(
      (id): id is string => Boolean(id)
    )
  );
  const plannedDone = plan.completed.filter((id) => plannedTaskIds.has(id)).length;
  const dayComplete =
    plan.mode !== 'free' && planCardCount() > 0 && plannedDone >= planCardCount();

  function handleParentComplete(name: string) {
    const next: Progress = {
      ...progress,
      onboarded: true,
      child: { name },
    };
    commit(next);
    speak(
      `你好，${name}。我是你的小勇士伙伴。点一下这里，我们就出发。`,
      {
        muted: next.settings.muted,
        voiceUri: next.settings.voiceUri,
        rate: next.settings.rate,
      }
    );
    setView('onboarding-child');
  }

  function handleToggleMute() {
    const muted = !progress.settings.muted;
    if (muted) stopSpeaking();
    commit({ ...progress, settings: { ...progress.settings, muted } });
  }

  function handleTaskFinish(task: MicroTask, result: TaskResult) {
    commit(commitTaskResult(progress, task, today, result));
  }

  function handlePlay(taskId: string) {
    const next = library.find((task) => task.id === taskId);
    if (!next) return;
    setActiveTask(next);
    setView('task');
  }

  function handleChoose(taskId: string) {
    commit({ ...progress, todayPlan: chosenTask(plan, taskId) });
  }

  function handleCompleteHome() {
    setActiveTask(null);
    if (dayComplete) {
      playSfx('filled', progress.settings);
      setView('finish');
      return;
    }
    setView('home');
  }

  function handleSettingsChange(settings: Settings) {
    commit({ ...progress, settings });
  }

  function handleImport(imported: Progress) {
    commit(imported);
  }

  function handleReset() {
    commit(resetLearningProgress(progress));
    setActiveTask(null);
    setView('home');
  }

  const completedTodayTasks = plan.completed
    .map((taskId) => library.find((task) => task.id === taskId))
    .filter((task): task is MicroTask => Boolean(task));

  return (
    <div
      className="app-shell"
      data-reduced-motion={
        progress.settings.reducedMotion ? 'true' : undefined
      }
      data-contrast={progress.settings.highContrast ? 'high' : undefined}
      data-font-size={progress.settings.largeText ? 'large' : undefined}
    >
      {view === 'onboarding-parent' && (
        <ParentSetup
          initialName={progress.child.name}
          muted={progress.settings.muted}
          voiceUri={progress.settings.voiceUri}
          rate={progress.settings.rate}
          onComplete={handleParentComplete}
        />
      )}

      {view === 'onboarding-child' && (
        <ChildDemo
          name={progress.child.name}
          muted={progress.settings.muted}
          voiceUri={progress.settings.voiceUri}
          rate={progress.settings.rate}
          onComplete={() => setView('home')}
        />
      )}

      {view === 'home' && (
        <Home
          name={progress.child.name}
          plan={plan}
          tasks={library}
          settings={progress.settings}
          stickerCount={stickers.length}
          onToggleMute={handleToggleMute}
          onPlay={handlePlay}
          onChoose={handleChoose}
          onWrapUp={() => setView('wrapup')}
          onOpenParent={() => setView('parent')}
          onOpenAlbum={() => setView('album')}
        />
      )}

      {view === 'task' && activeTask && (
        <TaskRunner
          task={activeTask}
          level={forcedLevel() ?? progress.tasks[activeTask.id]?.level ?? 1}
          settings={progress.settings}
          onFinish={handleTaskFinish}
          onHome={handleCompleteHome}
        />
      )}

      {view === 'finish' && (
        <FinishScreen
          completedCount={plan.completed.length}
          tasks={completedTodayTasks}
          onHome={() => setView('home')}
        />
      )}

      {view === 'wrapup' && (
        <SessionWrapUp
          completedToday={plan.completed.length}
          stickerCount={stickers.length}
          onHome={() => setView('home')}
        />
      )}

      {view === 'album' && (
        <StickerAlbum collected={stickers} onBack={() => setView('home')} />
      )}

      {view === 'parent' && (
        <ParentPage
          progress={progress}
          onBack={() => setView('home')}
          onSettingsChange={handleSettingsChange}
          onImport={handleImport}
          onReset={handleReset}
        />
      )}

      {import.meta.env.DEV && showInspector && (
        <PlanInspector progress={progress} />
      )}
    </div>
  );
}
