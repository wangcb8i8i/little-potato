import { useEffect, useMemo, useRef, useState } from 'react';
import { buildSession } from '@/learn/quiz';
import { groupById, sessionAt, stationById, TOTAL_SESSIONS } from '@/learn/content';
import { BLOCKS, attemptSalt, missedChars, stationsDone, weekProgress, type LearnState, type LessonDraft } from '@/learn/state';
import { isTeach } from '@/learn/session';
import type { Block } from '@/learn/types';
import { cnNumber } from '@/speech/numbers';
import { ensureVoices, speechHasChinese } from '@/speech/tts';
import { playOrSpeak } from '@/speech/clips';
import { Bean } from '@/components/Bean';
import { ParentGlyph, SpeakerGlyph } from '@/components/Glyph';

type Props = {
  state: LearnState;
  /** 上次没做完的现场：按钮变成「接着上次」，并从那一站进去 */
  resume: LessonDraft | null;
  onStart: (block: Block) => void;
  onParent: () => void;
};

const BLOCK_LABEL: Record<Block, string> = { math: '口算', pinyin: '拼音', char: '识字' };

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

/** 站牌上的图：三科各一个，不靠文字 */
function StationIcon({ block }: { block: Block }) {
  if (block === 'math') {
    return (
      <svg viewBox="0 0 48 48" fill="none" stroke="#3d3226" strokeWidth="2.8" strokeLinecap="round">
        <path d="M6 34h36" />
        <path d="M12 28v11" />
        <path d="M24 26v13" />
        <path d="M36 28v11" />
        <circle cx="24" cy="22" r="5.4" fill="#ffb84d" stroke="none" />
      </svg>
    );
  }
  if (block === 'pinyin') return <em>a</em>;
  return (
    <svg viewBox="0 0 48 48" fill="none">
      <rect x="3" y="3" width="42" height="42" rx="6" stroke="#e0cfa9" strokeWidth="2" />
      <path d="M24 3v42M3 24h42" stroke="#e8d8b6" strokeWidth="1.6" strokeDasharray="4 5" />
      <text
        x="24"
        y="33"
        textAnchor="middle"
        fontSize="24"
        fill="#3d3226"
        fontFamily="'WenKai Sub', 'Kaiti SC', serif"
      >
        天
      </text>
    </svg>
  );
}

function Flower({ size = 30 }: { size?: number }) {
  return (
    <svg viewBox="0 0 40 62" width={size * 0.65} aria-hidden>
      <path d="M20 60V30" stroke="#7cbb7c" strokeWidth="3" strokeLinecap="round" />
      <path d="M20 46c-8 0-12-4-12-9 7 0 11 4 12 9Z" fill="#8cc98c" />
      <g fill="#ffd88a">
        <circle cx="20" cy="13" r="7" />
        <circle cx="11" cy="20" r="7" />
        <circle cx="29" cy="20" r="7" />
        <circle cx="14" cy="29" r="7" />
        <circle cx="26" cy="29" r="7" />
      </g>
      <circle cx="20" cy="21" r="5.4" fill="#f59e0b" />
    </svg>
  );
}

function Footprint({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill={on ? '#ffb84d' : '#f6e3c4'} aria-hidden>
      <path d="M9 3c2.2 0 3.6 1.8 3.6 4 0 2-1 3-1 4.4 0 1.2.9 2 2.3 2.6 2 .8 3.1 2 3.1 4 0 2.4-2 4-4.6 4-2 0-3.2-.9-4.6-.9s-2.6.9-4.6.9C.6 22 0 20.4 0 18.4c0-2.1 1.3-3.3 3.4-4.2C5 13.5 5.8 12.7 5.8 11.4 5.8 10 5 9 5 7 5 4.8 6.8 3 9 3Z" />
    </svg>
  );
}

export function StartPage({ state, resume, onStart, onParent }: Props) {
  const n = state.sessionNo;
  const row = sessionAt(n);
  const missed = useMemo(() => missedChars(state).map((item) => item.ch), [state]);
  const done = useMemo(() => stationsDone(state, n), [state, n]);
  const left = BLOCKS.filter((b) => !done.includes(b));
  const week = weekProgress(state.history);

  /** 每站要判对错的题数：点行按它排。接？上一次时要用那一遍的题数，不是下一遍的 */
  const counts = useMemo(() => {
    const salts = {
      math: attemptSalt(state, n, 'math'),
      pinyin: attemptSalt(state, n, 'pinyin'),
      char: attemptSalt(state, n, 'char'),
    };
    if (resume && resume.n === n) salts[resume.block] = resume.salt;
    const tally: Record<Block, number> = { math: 0, pinyin: 0, char: 0 };
    for (const q of buildSession(n, missed, state.settings, salts)) {
      if (isTeach(q)) continue;
      tally[q.block] += 1;
    }
    return tally;
  }, [n, missed, state, resume]);

  const notes: Record<Block, string> = {
    math: `口算 · ${counts.math} 题`,
    pinyin: `拼音 · ${pinyinLabel(n)}`,
    char: `识字 · ${charLabel(n)}`,
  };

  const [holding, setHolding] = useState(false);
  /** 家长入口的长按计时：用计时器而不是动画事件，手抖一下也不会被取消 */
  const holdTimer = useRef<number | null>(null);
  useEffect(() => () => { if (holdTimer.current) window.clearTimeout(holdTimer.current); }, []);

  function startHold(event: React.PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    setHolding(true);
    if (holdTimer.current) window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      setHolding(false);
      onParent();
    }, 1200);
  }

  function endHold() {
    if (holdTimer.current) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    setHolding(false);
  }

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
    if (resume) return '上次做到一半，我们从中间接着来';
    if (!left.length) return '今天走完了，明天再来';
    if (done.length) return `还剩${cnNumber(left.length)}件事，我们接着来`;
    if (n === 1) return '我叫小豆，我们一起做三件事';
    return '今天也一起做三件事吧';
  }

  const goLabel = resume ? '接着上次' : !left.length ? '今天走完了' : done.length ? '接着走' : '开始';
  const goBlock = resume?.block ?? left[0] ?? null;

  return (
    <div className="home">
      <svg className="home__sky" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <defs>
          <linearGradient id="home-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff8ec" />
            <stop offset="0.52" stopColor="#fdf2de" />
            <stop offset="1" stopColor="#f8e9cb" />
          </linearGradient>
        </defs>
        <rect width="1280" height="800" fill="url(#home-sky)" />
        <circle cx="1120" cy="110" r="62" fill="#ffd88a" opacity="0.75" />
        <g fill="#ffffff" opacity="0.8">
          <ellipse cx="212" cy="120" rx="86" ry="48" />
          <ellipse cx="152" cy="146" rx="54" ry="30" />
          <ellipse cx="700" cy="86" rx="64" ry="36" />
          <ellipse cx="656" cy="102" rx="42" ry="25" />
        </g>
        <path d="M0 404c170-66 330-60 490 6s350 58 520-10 200-48 270-26v438H0Z" fill="#e9efd8" />
        <path d="M0 486c190-46 350-34 510 26s370 34 530-22 180-34 240-18v338H0Z" fill="#dfe8c6" />
      </svg>

      <div className="home__field">
        <button
          type="button"
          className="home__bean"
          onClick={() =>
            playOrSpeak(beanLine(), { voiceUri: state.voiceUri, muted: state.muted, rate: 0.92 })
          }
          aria-label="小豆"
        >
          <Bean mood={!left.length ? 'happy' : 'calm'} size={196} />
        </button>

        <div className="home__stops">
          <svg className="home__trail" viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden>
            <g fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 6">
              {BLOCKS.map((b, i) => (
                <path
                  key={b}
                  d={`M${i * 100 + 4} ${26 - i * 6}C${i * 100 + 34} ${24 - i * 6} ${i * 100 + 46} ${16 - i * 6} ${i * 100 + 96} ${14 - i * 6}`}
                  stroke={done.includes(b) ? '#ffb84d' : '#dccfae'}
                />
              ))}
            </g>
          </svg>

          {BLOCKS.map((block) => {
            const isDone = done.includes(block);
            return (
              <button
                key={block}
                type="button"
                className={isDone ? 'home__stop is-done' : 'home__stop'}
                onClick={() => onStart(block)}
                aria-label={`${BLOCK_LABEL[block]}：${notes[block]}`}
              >
                <span className="home__stop-note">{notes[block]}</span>
                <span className="home__stop-tile">
                  <StationIcon block={block} />
                  <span className="home__stop-badge">
                    <Flower size={72} />
                  </span>
                </span>
                <span className="home__stop-dots">
                  {Array.from({ length: Math.min(counts[block], 10) }, (_, d) => <i key={d} />)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        className={!left.length && !resume ? 'home__go is-rest' : 'home__go'}
        onClick={() => goBlock && onStart(goBlock)}
        disabled={!goBlock}
      >
        {goLabel}
      </button>

      <div className="home__meta">
        <div className="home__week" aria-hidden>
          {Array.from({ length: week.done }, (_, i) => <Footprint key={i} on />)}
        </div>
        <p className="home__note">
          第 {n} 次 · 第 {row.week} 周 · 这周 {week.done} 场
          <br />
          {left.length
            ? `今天还剩 ${left.length} 站：${left.map((b) => BLOCK_LABEL[b]).join('、')}`
            : '今天三站都走完了'}
          {n > TOTAL_SESSIONS && ' · 已进入复习'}
        </p>
      </div>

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
        <span className="home__parent">
          <button
            type="button"
            className={holding ? 'home__icon-btn is-holding' : 'home__icon-btn'}
            aria-label="家长（按住一秒）"
            onPointerDown={startHold}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            onLostPointerCapture={endHold}
          >
            <ParentGlyph />
          </button>
          <span className="home__parent-label">家长 · 按住</span>
        </span>
      </footer>

      {voiceState === 'none' && (
        <p className="home__warn">没有找到中文语音，请家长在系统里安装后再试</p>
      )}
    </div>
  );
}
