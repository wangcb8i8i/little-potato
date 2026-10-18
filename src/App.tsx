import { useState } from 'react';
import type { AppView, MicroTask, Progress, Settings } from '@/types';
import {
  loadProgress,
  markTaskCompleted,
  resetLearningProgress,
  saveProgress,
  todayKey,
} from '@/storage/progress';
import { speak, stopSpeaking } from '@/speech/tts';
import { getNextTask, getRemainingCount } from '@/content/queue';
import { ParentSetup } from '@/pages/Onboarding/ParentSetup';
import { ChildDemo } from '@/pages/Onboarding/ChildDemo';
import { Home } from '@/pages/Home/Home';
import { TaskRunner } from '@/pages/TaskRunner/TaskRunner';
import { ParentPage } from '@/pages/Parent/ParentPage';

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [view, setView] = useState<AppView>(() =>
    loadProgress().onboarded ? 'home' : 'onboarding-parent'
  );
  const [activeTask, setActiveTask] = useState<MicroTask | null>(null);

  const todayCompleted =
    progress.todayDate === todayKey() ? progress.todayCompletedCount : 0;
  const remaining = getRemainingCount(progress.completedTaskIds);
  const hasNext = getNextTask(progress.completedTaskIds) !== null;

  function commit(next: Progress) {
    setProgress(next);
    saveProgress(next);
  }

  function handleParentComplete(name: string) {
    const next: Progress = {
      ...progress,
      onboarded: true,
      child: { name },
      lastActiveDate: todayKey(),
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

  function handleTaskFinish(task: MicroTask) {
    commit(markTaskCompleted(progress, task.id, task.reward.id));
  }

  function handleStartTask() {
    const next = getNextTask(progress.completedTaskIds);
    if (!next) return;
    setActiveTask(next);
    setView('task');
  }

  function handleTaskHome() {
    setActiveTask(null);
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
          muted={progress.settings.muted}
          todayCompleted={todayCompleted}
          remaining={remaining}
          hasNext={hasNext}
          onToggleMute={handleToggleMute}
          onStartTask={handleStartTask}
          onOpenParent={() => setView('parent')}
        />
      )}

      {view === 'task' && activeTask && (
        <TaskRunner
          task={activeTask}
          settings={progress.settings}
          onFinish={handleTaskFinish}
          onHome={handleTaskHome}
        />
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
    </div>
  );
}
