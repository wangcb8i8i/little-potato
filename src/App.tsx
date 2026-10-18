import { useState } from 'react';
import type { AppView, Progress } from '@/types';
import { loadProgress, saveProgress } from '@/storage/progress';
import { speak, stopSpeaking } from '@/speech/tts';
import { ParentSetup } from '@/pages/Onboarding/ParentSetup';
import { ChildDemo } from '@/pages/Onboarding/ChildDemo';
import { Home } from '@/pages/Home/Home';
import { TaskPlaceholder } from '@/pages/TaskRunner/Placeholder';
import { ParentPlaceholder } from '@/pages/Parent/ParentPlaceholder';

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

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
      lastActiveDate: today(),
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
          onToggleMute={handleToggleMute}
          onStartTask={() => setView('task-placeholder')}
          onOpenParent={() => setView('parent-placeholder')}
        />
      )}

      {view === 'task-placeholder' && (
        <TaskPlaceholder onBack={() => setView('home')} />
      )}

      {view === 'parent-placeholder' && (
        <ParentPlaceholder onBack={() => setView('home')} />
      )}
    </div>
  );
}
