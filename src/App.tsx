import { useState } from 'react';
import type { AppView, MicroTask, Progress } from '@/types';
import {
  loadProgress,
  markTaskCompleted,
  saveProgress,
  todayKey,
} from '@/storage/progress';
import { speak, stopSpeaking } from '@/speech/tts';
import { getPlaceholderTask } from '@/content';
import { ParentSetup } from '@/pages/Onboarding/ParentSetup';
import { ChildDemo } from '@/pages/Onboarding/ChildDemo';
import { Home } from '@/pages/Home/Home';
import { TaskRunner } from '@/pages/TaskRunner/TaskRunner';
import { ParentPlaceholder } from '@/pages/Parent/ParentPlaceholder';

export default function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [view, setView] = useState<AppView>(() =>
    loadProgress().onboarded ? 'home' : 'onboarding-parent'
  );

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

  return (
    <div className="app-shell">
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
          completedToday={progress.lastCompletedDate === todayKey()}
          onToggleMute={handleToggleMute}
          onStartTask={() => setView('task')}
          onOpenParent={() => setView('parent-placeholder')}
        />
      )}

      {view === 'task' && (
        <TaskRunner
          task={getPlaceholderTask()}
          settings={progress.settings}
          onFinish={handleTaskFinish}
          onHome={() => setView('home')}
        />
      )}

      {view === 'parent-placeholder' && (
        <ParentPlaceholder onBack={() => setView('home')} />
      )}
    </div>
  );
}
