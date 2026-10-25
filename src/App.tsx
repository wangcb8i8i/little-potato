import { useCallback, useEffect, useMemo, useState } from 'react';
import { PlayPage } from '@/pages/Play/PlayPage';
import { StartPage } from '@/pages/Start/StartPage';
import { DonePage } from '@/pages/Done/DonePage';
import { SummaryPage } from '@/pages/Summary/SummaryPage';
import { CheckPage } from '@/pages/Check/CheckPage';
import type { CheckNodeId } from '@/learn/checks';
import type { Block, SessionStats } from '@/learn/types';
import {
  BLOCKS,
  attemptSalt,
  clearDraft,
  completeStation,
  learnedUpTo,
  loadDraft,
  loadState,
  missedChars,
  recordCheck,
  recordPartial,
  resetLearning,
  saveDraft,
  saveState,
  startAttempt,
  stationsDone,
  type LearnState,
  type LessonDraft,
} from '@/learn/state';
import { sessionAt } from '@/learn/content';
import { ensureVoices } from '@/speech/tts';
import { playOrSpeak } from '@/speech/clips';
import { cnNumber } from '@/speech/numbers';
import { SpeechDebug } from '@/dev/SpeechDebug';
import { LibraryApp } from '@/pages/Library/LibraryApp';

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

/** 新链路（学习库）挂在 ?next=1 后面：旧的三站一课一行不动，两边存档互不读写 */
function OldApp() {
  const [state, setState] = useState<LearnState>(initialState);
  const [draft, setDraft] = useState<LessonDraft | null>(loadDraft);

  // 语音列表在部分浏览器里异步到达，启动就先要一次
  useEffect(() => {
    void ensureVoices();
  }, []);
  const [view, setView] = useState<View>('start');
  const [lastStats, setLastStats] = useState<SessionStats | null>(null);
  const [lastSession, setLastSession] = useState(1);
  const [lastBlock, setLastBlock] = useState<Block>('math');
  /** 这一课用的是第几遍：进站时就定下来，中途不再变 */
  const [lessonSalt, setLessonSalt] = useState(1);
  const [checkNode, setCheckNode] = useState<CheckNodeId>(0);

  /** 接受对象或更新函数：连点两个旋钮时，后一次要看到前一次的结果 */
  function commit(next: LearnState | ((prev: LearnState) => LearnState)) {
    setState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      saveState(value);
      return value;
    });
  }

  function handleStart(block: Block) {
    const n = state.sessionNo;
    const picking = draft && draft.n === n && draft.block === block && draft.idx > 0 ? draft : null;
    const salt = picking?.salt ?? attemptSalt(state, n, block);
    if (!picking) commit(startAttempt(state, n, block));
    // iPad Safari 要求第一次朗读由点击触发，否则后面自动朗读会被静音
    playOrSpeak(picking ? '接着上次，从中间继续' : `第${cnNumber(n)}次`, {
      voiceUri: state.voiceUri,
      muted: state.muted,
      rate: 0.9,
    });
    setLastSession(n);
    setLastBlock(block);
    setLessonSalt(salt);
    setView('lesson');
  }

  /** 走完一站：三站齐才进结束页，否则回首页接着走下一站 */
  function handleFinish(stats: SessionStats) {
    const { state: next, session } = completeStation(state, lastSession, lastBlock, stats);
    commit(next);
    if (session) {
      setLastStats(session);
      setView('done');
    } else {
      setView('start');
    }
  }

  function handleReset() {
    commit(resetLearning(state));
    handleDraft(null);
    setView('start');
  }

  function handleExit(stats: SessionStats) {
    // 答过至少 3 题才记一次「部分完成」，否则滑一下退出也算来过就太轻了
    if ((stats.answered ?? 0) >= 3) commit(recordPartial(state, lastSession, lastBlock, stats));
    // 已经合进字档案的那部分不能再留到草稿里，否则接着做会重复计数
    const kept = loadDraft();
    if (kept) handleDraft({ ...kept, tally: {} });
    // 中途离开不算一次，得当场告诉孩子，否则他以为自己做完了
    playOrSpeak('这次先到这里，明天接着来', { voiceUri: state.voiceUri, muted: state.muted, rate: 0.9 });
    setView('start');
  }

  const row = sessionAt(state.sessionNo);
  const missed = useMemo(() => missedChars(state).map((item) => item.ch), [state]);
  const handleDraft = useCallback((next: LessonDraft | null) => {
    setDraft(next);
    if (next) saveDraft(next);
    else clearDraft();
  }, []);
  /** 只有次数、站点都对得上，且已经做过几题的草稿才算「接着上次」 */
  const resume =
    draft && draft.n === state.sessionNo && draft.block && draft.idx > 0 ? draft : null;
  const doneBlocks = useMemo(() => stationsDone(state, state.sessionNo), [state]);

  return (
    <div className="app-shell">
      {view === 'start' && (
        <StartPage
          state={state}
          resume={resume}
          onStart={handleStart}
          onParent={() => setView('summary')}
        />
      )}

      {view === 'lesson' && (
        <PlayPage
          key={`${lastSession}-${lastBlock}-${lessonSalt}`}
          sessionNo={lastSession}
          block={lastBlock}
          blocksDone={doneBlocks}
          settings={state.settings}
          salt={lessonSalt}
          voiceUri={state.voiceUri}
          muted={state.muted}
          missed={missed}
          draft={resume}
          onDraft={handleDraft}
          onFinish={handleFinish}
          onExit={handleExit}
        />
      )}

      {view === 'done' && lastStats && (
        <DonePage
          sessionNo={lastSession}
          collected={lastStats.collected ?? []}
          flowers={lastStats.correct}
          total={lastStats.total ?? lastStats.correct}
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
            const left = BLOCKS.find((b) => !doneBlocks.includes(b)) ?? 'math';
            handleStart(left);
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

export default function App() {
  const library = new URLSearchParams(window.location.search).get('next') === '1';
  return library ? <LibraryApp /> : <OldApp />;
}
