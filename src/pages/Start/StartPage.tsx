import { useEffect, useMemo, useState } from 'react';
import { buildSession } from '@/learn/quiz';
import { groupById, sessionAt, stationById, TOTAL_SESSIONS } from '@/learn/content';
import type { LearnState } from '@/learn/state';
import { missedChars, todayKey, weekProgress } from '@/learn/state';import { cnNumber } from '@/speech/numbers';
import { ensureVoices, speechHasChinese } from '@/speech/tts';
import { playOrSpeak } from '@/speech/clips';
import { Bean } from '@/components/Bean';
import { ParentGlyph, PlayGlyph, SpeakerGlyph } from '@/components/Glyph';

type Props = {
  state: LearnState;
  locked: boolean;
  onStart: () => void;
  onParent: () => void;
};

function pinyinLabel(n: number): string {
  const row = sessionAt(n);
  if (row.py.kind === 'station') {
    return [
      row.py.newStation && `新 ${stationById.get(row.py.newStation)?.title ?? ''}`,
      row.py.reviewStation && `回顾 ${stationById.get(row.py.reviewStation)?.title ?? row.py.reviewStation}`,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  return row.py.tier === 'two' ? '两拼混合' : row.py.tier === 'triple' ? '三拼与整体认读' : '陌生字拼读';
}

function charLabel(n: number): string {
  const row = sessionAt(n);
  return [...row.newGroups, ...row.reviews]
    .map((id) => groupById.get(id)?.chars.join('') ?? '')
    .filter(Boolean)
    .join(' ');
}

export function StartPage({ state, locked, onStart, onParent }: Props) {
  const n = state.sessionNo;
  const row = sessionAt(n);

  /** 「先看一遍」的卡片不是题，不计入家长看的题量 */
  function lineFor(sessionNo: number): string {
    const counts: Record<string, number> = { math: 0, pinyin: 0, char: 0 };
    for (const q of buildSession(sessionNo, missed)) {
      if (q.kind === 'py-teach' || q.kind === 'char-teach') continue;
      counts[q.block] += 1;
    }
    return `口算 ${counts.math} 题 · 拼音 ${pinyinLabel(sessionNo)} · 识字 ${charLabel(sessionNo)}`;
  }

  const lastDone = [...state.history].filter((h) => !h.partial).pop();
  const [holding, setHolding] = useState(false);

  const week = weekProgress(state.history);
  const missed = useMemo(() => missedChars(state).map((item) => item.ch), [state]);
  const finished = state.history.filter((record) => !record.partial).length;
  const doneToday = state.history.some((h) => h.date === todayKey() && !h.partial);

  const [voiceState, setVoiceState] = useState<'loading' | 'ready' | 'none'>('loading');

  useEffect(() => {
    let alive = true;
    void ensureVoices().then(() => {
      if (alive) setVoiceState(speechHasChinese() ? 'ready' : 'none');
    });
    return () => {
      alive = false;
    };
  }, []);

  /** 小豆说的话跟着状态走，不是随机 */
  function beanLine(): string {
    if (doneToday) return '今天做过啦，明天再来';
    if (n === 1) return '我叫小豆，我们一起做三件事';
    if (week.met) return '这周已经够了，想再来一次也很好';
    if (week.done > 0) return `这周还差${cnNumber(week.target - week.done)}次，我们一起做`;
    return '今天也一起做三件事吧';
  }

  /** 周目标达成前不给“失败”的说法，只说还差几次 */
  function weekLine(): string {
    if (week.met && week.streak >= 2) return `这周够了 · 连着 ${week.streak} 周都够了`;
    if (week.met) return '这周够了';
    if (week.done === 0) return '这周还没开始 · 做一次就算数';
    return `这周 ${week.done}/${week.target} · 再来 ${week.target - week.done} 次就够`;
  }

  return (
    <div className="home">
      <div className="home__scene" aria-hidden>
        <svg viewBox="0 0 400 260" className="home__sky" preserveAspectRatio="xMidYMid slice">
          <circle cx="334" cy="52" r="26" fill="#ffd88a" opacity="0.9" />
          <g fill="#ffffff" opacity="0.85">
            <ellipse cx="96" cy="58" rx="34" ry="20" />
            <ellipse cx="70" cy="66" rx="22" ry="14" />
            <ellipse cx="262" cy="40" rx="26" ry="15" />
            <ellipse cx="242" cy="47" rx="17" ry="11" />
          </g>
          <path d="M0 214c60-26 120-26 180 0s140 26 220-6v52H0z" fill="#e9efd8" />
          <path d="M0 236c70-18 130-14 190 6s150 12 210-10v28H0z" fill="#dfe8c6" />
        </svg>
      </div>

      <button
        type="button"
        className="home__bean"
        onClick={() =>
          playOrSpeak(beanLine(), { voiceUri: state.voiceUri, muted: state.muted, rate: 0.92 })
        }
        aria-label="小豆"
      >
        <Bean mood={doneToday ? 'happy' : 'calm'} />
      </button>

      <button
        type="button"
        className={locked ? 'home__go is-locked' : 'home__go'}
        onClick={() => {
          if (locked) {
            playOrSpeak('今天做过啦，明天再来', { voiceUri: state.voiceUri, muted: state.muted, rate: 0.9 });
            return;
          }
          onStart();
        }}
        aria-label={locked ? '今天已经做过' : '开始'}
      >
        <PlayGlyph size={72} />
      </button>

      <section className="home__week" aria-label="这周的次数">
        <div className="week-bar">
          {Array.from({ length: week.target }).map((_, i) => (
            <i
              key={i}
              className={i < week.done ? 'is-done' : i === week.done ? 'is-next' : ''}
            />
          ))}
        </div>
        <p className="home__stats">{weekLine()}</p>
      </section>

      {lastDone && (
        <p className="home__caption">上次（第 {lastDone.n} 次）：{lineFor(lastDone.n)}</p>
      )}
      <p className="home__caption">
        下次：{lineFor(n)}
      </p>
      <p className="home__small">
        第 {n} 次 · 第 {row.week} 周 · 共完成 {finished} 次
        {state.sessionNo > TOTAL_SESSIONS ? ' · 已进入复习' : ''}
      </p>

      <footer className="home__foot">
        <button
          type="button"
          className={state.muted ? 'home__icon-btn is-off' : 'home__icon-btn'}
          aria-label={state.muted ? '提示音已关' : '试一下声音'}
          onClick={() =>
            playOrSpeak('小豆在这儿，我们开始吧', { voiceUri: state.voiceUri, muted: state.muted })
          }
        >
          <SpeakerGlyph size={26} />
        </button>
        <button
          type="button"
          className={holding ? 'home__icon-btn is-holding' : 'home__icon-btn'}
          aria-label="家长"
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
          onAnimationEnd={() => {
            if (!holding) return;
            setHolding(false);
            onParent();
          }}
        >
          <ParentGlyph />
        </button>
      </footer>

      {voiceState === 'none' && (
        <p className="home__warn">没有找到中文语音，请家长在系统里安装后再试</p>
      )}
    </div>
  );
}
