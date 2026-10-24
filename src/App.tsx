import { useEffect, useMemo, useState } from 'react';
import { LessonPage } from '@/pages/Lesson/LessonPage';
import { StartPage } from '@/pages/Start/StartPage';
import { DonePage } from '@/pages/Done/DonePage';
import { SummaryPage } from '@/pages/Summary/SummaryPage';
import { CheckPage } from '@/pages/Check/CheckPage';
import type { CheckNodeId } from '@/learn/checks';
import type { SessionStats } from '@/learn/types';
import {
  completeSession,
  doneToday,
  learnedUpTo,
  loadState,
  missedChars,
  recordCheck,
  recordPartial,
  resetLearning,
  saveState,
  weekProgress,
  type LearnState,
} from '@/learn/state';
import { sessionAt } from '@/learn/content';
import { ensureVoices } from '@/speech/tts';
import { playOrSpeak } from '@/speech/clips';
import { cnNumber } from '@/speech/numbers';
import { SpeechDebug } from '@/dev/SpeechDebug';

type View = 'start' | 'lesson' | 'done' | 'summary' | 'check';

function initialState(): LearnState {
  const state = loadState();
  if (!import.meta.env.DEV) return state;
  const forced = new URLSearchParams(window.location.search).get('s');
  if (forced) {
    const n = Number(forced);
    if (Number.isFinite(n) && n >= 1) return { ...state, sessionNo: n };
  }
  return state;
}

export default function App() {
  const [state, setState] = useState<LearnState>(initialState);

  // 语音列表在部分浏览器里异步到达，启动就先要一次
  useEffect(() => {
    void ensureVoices();
  }, []);
  const [view, setView] = useState<View>('start');
  const [lastStats, setLastStats] = useState<SessionStats | null>(null);
  const [lastSession, setLastSession] = useState(1);
  const [checkNode, setCheckNode] = useState<CheckNodeId>(0);
  /** 家长页开的「今天再加练一次」，只在本次会话内有效 */
  const [extraToday, setExtraToday] = useState(false);

  const lockedToday = doneToday(state) && !extraToday;

  function commit(next: LearnState) {
    setState(next);
    saveState(next);
  }

  function handleStart() {
    if (lockedToday) return;
    // iPad Safari 要求第一次朗读由点击触发，否则后面自动朗读会被静音
    playOrSpeak(`第${cnNumber(state.sessionNo)}次`, {
      voiceUri: state.voiceUri,
      muted: state.muted,
      rate: 0.9,
    });
    setLastSession(state.sessionNo);
    setView('lesson');
  }

  function handleFinish(stats: SessionStats) {
    const next = completeSession(state, lastSession, stats);
    commit(next);
    setLastStats(stats);
    setView('done');
  }

  function handleReset() {
    commit(resetLearning(state));
    setExtraToday(false);
    setView('start');
  }

  function handleExit(stats: SessionStats) {
    // 答过至少 3 题才记一次「部分完成」，否则滑一下退出也算来过就太轻了
    if ((stats.answered ?? 0) >= 3) commit(recordPartial(state, lastSession, stats));
    // 中途离开不算一次，得当场告诉孩子，否则他以为自己做完了
    playOrSpeak('这次先到这里，明天接着来', { voiceUri: state.voiceUri, muted: state.muted, rate: 0.9 });
    setView('start');
  }

  const row = sessionAt(state.sessionNo);
  const missed = useMemo(() => missedChars(state).map((item) => item.ch), [state]);

  return (
    <div className="app-shell">
      {view === 'start' && (
        <StartPage
          state={state}
          locked={lockedToday}
          onStart={handleStart}
          onParent={() => setView('summary')}
        />
      )}

      {view === 'lesson' && (
        <LessonPage
          key={lastSession}
          sessionNo={lastSession}
          voiceUri={state.voiceUri}
          muted={state.muted}
          missed={missed}
          onFinish={handleFinish}
          onExit={handleExit}
        />
      )}

      {view === 'done' && lastStats && (
        <DonePage
          sessionNo={lastSession}
          collected={lastStats.collected}
          week={weekProgress(state.history)}
          voiceUri={state.voiceUri}
          muted={state.muted}
          onHome={() => setView('start')}
        />
      )}

      {view === 'summary' && (
        <SummaryPage
          state={state}
          onBack={() => setView('start')}
          onChange={commit}
          onReset={handleReset}
          onStartCheck={(node) => {
            setCheckNode(node);
            setView('check');
          }}
          onExtra={() => {
            setExtraToday(true);
            setLastSession(state.sessionNo);
            setView('lesson');
          }}
        />
      )}

      {view === 'check' && (
        <CheckPage
          node={checkNode}
          learnedBy={learnedUpTo(state)}
          onDone={(record) => {
            commit(recordCheck(state, record));
            setView('summary');
          }}
          onExit={() => setView('summary')}
        />
      )}

      {new URLSearchParams(window.location.search).has('debug') && <SpeechDebug muted={state.muted} />}

      {import.meta.env.DEV && view === 'start' && (
        <p className="dev-hint">
          第 {state.sessionNo} 次 · 周 {row.week} · {row.py.kind === 'station' ? '拼音站' : '拼音巩固'}
        </p>
      )}
    </div>
  );
}
