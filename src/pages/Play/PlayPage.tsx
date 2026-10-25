import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildScreens, isTeach, SEGMENTS, type PlayScreen } from '@/learn/session';
import type { Block, CharTally, Question, SessionStats } from '@/learn/types';
import type { Settings } from '@/learn/settings';
import { sessionAt, groupById, displaySyllable, charByChar } from '@/learn/content';
import { todayKey, type LessonDraft } from '@/learn/state';
import { cnNumber, mathSpeech } from '@/speech/numbers';
import { playOrSpeak, playSequence, queueSpeak, stopAudio } from '@/speech/clips';
import { Bean, CharField, FlowerBand, MathRoad, PinyinPick, PinyinTone, PinyinTrack, TeachCard, flowerSlots } from './formats';
import { ExitGlyph, PlayGlyph } from '@/components/Glyph';

type Props = {
  sessionNo: number;
  /** 只做这一站：不排开场与过场 */
  block?: Block;
  /** 这一场已经走完的站，顶栏拿它显示哪几段亮了 */
  blocksDone?: Block[];
  /** 家长设的难度、题量、复习强度、题型 */
  settings: Settings;
  /** 这一遍的编号：同一个站重做就是新的一遍，题面跟着它换 */
  salt: number;
  voiceUri: string | null;
  muted: boolean;
  missed?: string[];
  /** 上一次没做完的那一屏；idx 是屏幕下标，不是题目下标 */
  draft: LessonDraft | null;
  onDraft: (draft: LessonDraft | null) => void;
  onFinish: (stats: SessionStats) => void;
  onExit: (stats: SessionStats) => void;
};

/** 题目要读的那一句。看图选字没有朗读串，回查这个字本身的读音 */
function speechOf(q: Question): string | null {
  if (q.kind === 'math') return null;
  if (q.kind === 'char-icon') return charByChar.get(q.char)?.speak ?? null;
  return q.speak;
}

const PRAISE = ['对了', '真棒', '答对了', '好厉害'];
const TRANSFER_X = [16, 50, 84];

/** 拼合题：选项是 "b+a" 这种过程串，拆成声母、韵母两栏 */
function splitParts(parts: string): [string, string] | null {
  const at = parts.indexOf('+');
  if (at < 0) return null;
  return [parts.slice(0, at), parts.slice(at + 1)];
}

function poolsFrom(options: string[]): { sm: string[]; ym: string[] } {
  const sm = new Set<string>();
  const ym = new Set<string>();
  for (const option of options) {
    const pair = splitParts(option);
    if (pair) {
      sm.add(pair[0]);
      ym.add(pair[1]);
    }
  }
  return { sm: [...sm].sort(), ym: [...ym].sort() };
}

function instructionFor(q: Question): string {
  if (isTeach(q)) return '先看一遍，跟着读';
  switch (q.kind) {
    case 'math':
      return '口算';
    case 'py-tone':
      return '听一听，是第几声';
    case 'py-form':
      return '听一听，是哪一组字母';
    case 'char-icon':
      return '看这个字，选一张图';
    case 'char-sound':
      return '听一听，是哪一个字';
    default:
      return '听一听，是哪一个';
  }
}

export function PlayPage({ sessionNo, block, blocksDone = [], settings, salt, voiceUri, muted, missed = [], draft, onDraft, onFinish, onExit }: Props) {
  const screens = useMemo(
    () => buildScreens(sessionNo, missed, block, settings, salt),
    [sessionNo, missed, block, settings, salt],
  );
  const judged = useMemo(
    () => screens.filter((s) => s.kind === 'question' && !isTeach(s.q)).length,
    [screens],
  );
  const slots = useMemo(() => flowerSlots(judged), [judged]);

  // 草稿是别的站、别的遍的现场时不能接着做：题不一样，下标对上的位置也不是同一题
  const resume =
    draft &&
    draft.n === sessionNo &&
    draft.block === block &&
    draft.salt === salt &&
    draft.idx > 0 &&
    draft.idx < screens.length
      ? draft
      : null;
  const [at, setAt] = useState(resume?.idx ?? 0);
  const [flowers, setFlowers] = useState(resume?.correct ?? 0);
  const [phase, setPhase] = useState<'idle' | 'right' | 'reveal'>('idle');
  const [wrong, setWrong] = useState<number[]>([]);
  const [wrongChars, setWrongChars] = useState<string[]>([]);
  const [wrongTones, setWrongTones] = useState<string[]>([]);
  const [pick, setPick] = useState<{ sm: string | null; ym: string | null }>({ sm: null, ym: null });
  const [mergeOut, setMergeOut] = useState<string | null>(null);
  const [praise, setPraise] = useState('');
  const [transferGo, setTransferGo] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  const tally = useRef<Record<string, CharTally>>(resume?.tally ?? {});
  const stats = useRef({
    correct: resume?.correct ?? 0,
    wrong: resume?.wrong ?? 0,
    collected: resume?.collected ?? ([] as string[]),
  });
  /** 这一题试了几次：两次还没对就亮答案 */
  const tries = useRef(0);
  const taught = useRef(new Set<string>());
  const timers = useRef<number[]>([]);
  // 草稿里已经花掉的秒数要接上，否则「今天做了多久」会被一次中断清零
  const startedAt = useRef(Date.now() - (resume?.seconds ?? 0) * 1000);

  const screen: PlayScreen | undefined = screens[at];

  const todayChars = useMemo(
    () => sessionAt(sessionNo).newGroups.flatMap((id) => groupById.get(id)?.chars ?? []),
    [sessionNo],
  );

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  const clearTimers = useCallback(() => {
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }, []);

  const bump = useCallback((ch: string, what: 'seen' | 'hit' | 'miss') => {
    const day = todayKey();
    const prev = tally.current[ch] ?? { seen: 0, hit: 0, miss: 0, last: day };
    tally.current = { ...tally.current, [ch]: { ...prev, [what]: prev[what] + 1, last: day } };
  }, []);

  const report = useCallback(
    (partial: boolean) =>
      ({
        correct: stats.current.correct,
        wrong: stats.current.wrong,
        seconds: Math.round((Date.now() - startedAt.current) / 1000),
        answered: stats.current.correct + stats.current.wrong,
        collected: stats.current.collected,
        tally: tally.current,
        total: judged,
        ...(partial ? { partial: true } : {}),
      }) satisfies SessionStats,
    [judged],
  );

  const advance = useCallback(() => {
    clearTimers();
    if (at + 1 >= screens.length) {
      onDraft(null);
      onFinish(report(false));
      return;
    }
    setAt(at + 1);
  }, [at, screens.length, onFinish, report, clearTimers, onDraft]);

  /** 每换一屏：清掉上一题的临时状态，再把这一屏该说的话说掉 */
  useEffect(() => {
    setPhase('idle');
    setWrong([]);
    setWrongChars([]);
    setWrongTones([]);
    setPick({ sm: null, ym: null });
    setMergeOut(null);
    tries.current = 0;

    if (!screen) return;
    if (screen.kind === 'transfer') {
      setTransferGo(false);
      const id = window.setTimeout(() => setTransferGo(true), 60);
      playOrSpeak(SEGMENTS[screen.to].label, { voiceUri, muted });
      // 过场是「小豆走过去」的呼吸，不是一屏需要操作的内容：走到就继续
      later(advance, 1750);
      return () => window.clearTimeout(id);
    }
    if (screen.kind !== 'question') return;

    const q = screen.q;
    const first = !taught.current.has(instructionFor(q));
    if (first) taught.current.add(instructionFor(q));

    const speech = speechOf(q);
    if (q.kind === 'math') {
      const sentence = mathSpeech(q.a, q.op, q.b);
      if (first) playSequence([instructionFor(q), sentence], { voiceUri, muted });
      else playOrSpeak(sentence, { voiceUri, muted });
    } else if (speech) {
      if (first) playSequence([instructionFor(q), speech], { voiceUri, muted });
      else playOrSpeak(speech, { voiceUri, muted });
    }
  }, [at, screen, voiceUri, muted, advance, later]);

  /** 每换一屏存一份草稿：中途被叫走也能接着做 */
  useEffect(() => {
    if (at === 0) return;
    onDraft({
      n: sessionNo,
      block: block ?? 'math',
      salt,
      idx: at,
      collected: stats.current.collected,
      correct: stats.current.correct,
      wrong: stats.current.wrong,
      tally: tally.current,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
    });
  }, [at, sessionNo, block, salt, onDraft]);

  useEffect(
    () => () => {
      clearTimers();
      stopAudio();
    },
    [clearTimers],
  );

  // 仅供自动化走过场：开发期把当前屏暴露出来，方便截图与答题
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__play = {
      at,
      kind: screen?.kind,
      q: screen?.kind === 'question' ? screen.q : null,
    };
  }, [at, screen]);

  /** 答对：开一朵花。奖励长在场地里，不弹分、不弹卡 */
  const correct = useCallback(
    (char?: string) => {
      clearTimers();
      stats.current.correct += 1;
      setPhase('right');
      setFlowers((n) => n + 1);
      const word = PRAISE[Math.floor(Math.random() * PRAISE.length)];
      setPraise(word);
      playOrSpeak(word, { voiceUri, muted });
      later(() => setPraise(''), 900);
      if (char) {
        bump(char, 'hit');
        if (todayChars.includes(char) && !stats.current.collected.includes(char)) {
          stats.current.collected = [...stats.current.collected, char];
        }
      }
      later(advance, 1100);
    },
    [advance, bump, clearTimers, later, muted, todayChars, voiceUri],
  );

  /** 答错：第一次只抖一下，第二次亮出答案再走 */
  const wrongOnce = useCallback(
    (feedback: 'interrupt' | 'queue', char?: string) => {
      stats.current.wrong += 1;
      tries.current += 1;
      if (char) bump(char, 'miss');
      if (feedback === 'interrupt') playOrSpeak('再试一次', { voiceUri, muted });
      else queueSpeak('再试一次', { voiceUri, muted });
    },
    [bump, muted, voiceUri],
  );

  function finishWrong(revealDelay: number) {
    setPhase('reveal');
    later(advance, revealDelay);
  }

  if (!screen) return null;

  // 过场时小豆已经站在下一站，顶栏也该跟着亮下一段
  const seg =
    screen.kind === 'question' ? screen.seg : screen.kind === 'transfer' ? screen.to : 0;
  const segSeq = screen.kind === 'question' ? screen.seq : 0;
  const segTotal = screen.kind === 'question' ? screen.segTotal : 0;

  return (
    <div className="play">
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
        <div className="play__cloud play__cloud--a" />
        <div className="play__cloud play__cloud--b" />
      </div>

      {screen.kind !== 'intro' && (
        <div className="play__top">
          <div className="play__bean" style={{ width: 42, height: 42 }}>
            <Bean />
          </div>
          <div className="play__segs">
            {SEGMENTS.map((s, i) => (
              <span
                key={s.key}
                className={
                  i === seg
                    ? 'play__seg is-on'
                    : blocksDone.includes(s.key)
                      ? 'play__seg is-done'
                      : 'play__seg'
                }
              >
                <i />
                {i === seg && (
                  <span className="play__dots">
                    {Array.from({ length: segTotal }, (_, d) => (
                      <i key={d} className={d < segSeq ? 'is-on' : ''} />
                    ))}
                  </span>
                )}
              </span>
            ))}
          </div>
          <span className="play__grow" />
          <button type="button" className="play__exit" onClick={() => setConfirmExit(true)}>
            今天先到这里
          </button>
        </div>
      )}

      <div className="play__body">
        {screen.kind === 'intro' && (
          <div className="intro">
            <div className="intro__bean">
              <Bean />
            </div>
            <h1>今天走三个地方</h1>
            <div className="intro__map">
              {SEGMENTS.map((s, i) => (
                <span key={s.key} style={{ display: 'contents' }}>
                  {i > 0 && <i className="intro__link" />}
                  <span className="intro__stop">
                    <b>{s.place}</b>
                    <small>{s.label}</small>
                  </span>
                </span>
              ))}
            </div>
            <button
              type="button"
              className="intro__go"
              onClick={() => {
                // iPad Safari 只认用户手势那一次，这里必须出声
                playOrSpeak(`第${cnNumber(sessionNo)}次`, { voiceUri, muted });
                advance();
              }}
            >
              出发
            </button>
          </div>
        )}

        {screen.kind === 'transfer' && (
          <div className="transfer">
            <div className="transfer__lane">
              <div className="transfer__track" />
              {TRANSFER_X.map((x, i) => (
                <div
                  key={i}
                  className={i < screen.to ? 'transfer__mark is-past' : 'transfer__mark'}
                  style={{ left: `${x}%` }}
                >
                  <i />
                  <small>{SEGMENTS[i].label}</small>
                </div>
              ))}
              <div
                className="transfer__walker"
                style={{ left: `${TRANSFER_X[transferGo ? screen.to : screen.to - 1]}%` }}
              >
                <Bean />
              </div>
            </div>
            <h2>
              第{['', '二', '三'][screen.to]}站 · {SEGMENTS[screen.to].label}
            </h2>
            <p>小豆走到{SEGMENTS[screen.to].place}边</p>
          </div>
        )}

        {screen.kind === 'question' && (
          <QuestionBody
            q={screen.q}
            phase={phase}
            wrong={wrong}
            wrongChars={wrongChars}
            wrongTones={wrongTones}
            pick={pick}
            mergeOut={mergeOut}
            voiceUri={voiceUri}
            muted={muted}
            onAdvance={() => advance()}
            onReplay={() => {
              const q = screen.q;
              if (q.kind === 'math') {
                playOrSpeak(mathSpeech(q.a, q.op, q.b), { voiceUri, muted });
                return;
              }
              const speech = speechOf(q);
              if (speech) playOrSpeak(speech, { voiceUri, muted });
            }}
            onMathPick={(value) => {
              const q = screen.q;
              if (q.kind !== 'math' || phase !== 'idle') return;
              if (value === q.options[q.answer]) return correct();
              setWrong((l) => [...l, value]);
              wrongOnce('interrupt');
              if (tries.current >= 2) {
                // 数学：抢断说完「再试一次」，再把题目重读一遍
                queueSpeak(mathSpeech(q.a, q.op, q.b), { voiceUri, muted });
                finishWrong(1900);
              }
            }}
            onTonePick={(option) => {
              const q = screen.q;
              if (q.kind !== 'py-tone' || phase !== 'idle') return;
              if (option === q.options[q.answer]) return correct();
              setWrongTones((l) => [...l, option]);
              wrongOnce('queue');
              if (tries.current >= 2) finishWrong(1900);
            }}
            onPickIndex={(index) => {
              const q = screen.q;
              if ((q.kind !== 'py-pick' && q.kind !== 'py-form') || phase !== 'idle') return;
              if (index === q.answer) return correct();
              setWrong((l) => [...l, index]);
              wrongOnce('queue');
              if (tries.current >= 2) finishWrong(1900);
            }}
            onTrackPick={(kind, value) => {
              const q = screen.q;
              if (q.kind !== 'py-form' || phase !== 'idle') return;
              const next = { ...pick, [kind]: value };
              setPick(next);
              if (!next.sm || !next.ym) return;
              const target = splitParts(q.options[q.answer]);
              if (target && target[0] === next.sm && target[1] === next.ym) return correct();
              setMergeOut(next.sm + next.ym);
              wrongOnce('queue');
              if (tries.current >= 2) return finishWrong(1900);
              later(() => {
                setPick({ sm: null, ym: null });
                setMergeOut(null);
              }, 800);
            }}
            onCharPick={(ch) => {
              const q = screen.q;
              if ((q.kind !== 'char-sound' && q.kind !== 'char-icon') || phase !== 'idle') return;
              if (ch === q.char) return correct(q.char);
              setWrongChars((l) => [...l, ch]);
              wrongOnce('queue', q.char);
              if (tries.current >= 2) return finishWrong(1900);
            }}
          />
        )}
      </div>

      {screen.kind === 'question' && !isTeach(screen.q) && (
        <FlowerBand slots={slots} shown={flowers} />
      )}

      <p className={praise ? 'praise is-on' : 'praise'} role="status" aria-live="polite">
        {praise}
      </p>

      {confirmExit && (
        <div className="exit" role="dialog" aria-label="今天先到这里">
          <button
            type="button"
            className="exit__stay"
            onClick={() => setConfirmExit(false)}
            aria-label="继续做"
          >
            <PlayGlyph size={76} />
          </button>
          <button
            type="button"
            className="exit__leave"
            onClick={() => onExit(report(true))}
            aria-label="今天到这里"
          >
            <ExitGlyph size={40} />
          </button>
        </div>
      )}
    </div>
  );
}

type BodyProps = {
  q: Question;
  phase: 'idle' | 'right' | 'reveal';
  wrong: number[];
  wrongChars: string[];
  wrongTones: string[];
  pick: { sm: string | null; ym: string | null };
  mergeOut: string | null;
  voiceUri: string | null;
  muted: boolean;
  onAdvance: () => void;
  onReplay: () => void;
  onMathPick: (value: number) => void;
  onTonePick: (option: string) => void;
  onPickIndex: (index: number) => void;
  onTrackPick: (kind: 'sm' | 'ym', value: string) => void;
  onCharPick: (ch: string) => void;
};

function QuestionBody(props: BodyProps) {
  const { q, phase } = props;
  const done = phase !== 'idle';

  if (isTeach(q)) return <TeachCard q={q} onNext={props.onAdvance} onReplay={props.onReplay} />;

  if (q.kind === 'math') {
    return (
      <MathRoad
        q={q}
        wrong={props.wrong}
        solved={done ? q.options[q.answer] : null}
        onPick={props.onMathPick}
        onReplay={props.onReplay}
      />
    );
  }

  if (q.kind === 'py-tone') {
    return (
      <PinyinTone
        speak={q.speak}
        options={q.options}
        wrong={props.wrongTones}
        solved={done}
        onPick={props.onTonePick}
        onReplay={props.onReplay}
      />
    );
  }

  if (q.kind === 'py-form') {
    const target = splitParts(q.options[q.answer]);
    const pools = poolsFrom(q.options);
    // 两栏里有一栏只有一个选项时，「拼合」就没有选择可做，退回成听音选形
    if (!target || pools.sm.length < 2 || pools.ym.length < 2) {
      return (
        <PinyinPick
          options={q.options}
          answer={q.answer}
          wrong={props.wrong}
          solvedIndex={done ? q.answer : null}
          onPick={props.onPickIndex}
          onReplay={props.onReplay}
        />
      );
    }
    return (
      <PinyinTrack
        smPool={pools.sm}
        ymPool={pools.ym}
        picked={props.pick}
        result={props.mergeOut ?? (done ? displaySyllable(q.speak) : null)}
        solved={done}
        onPick={props.onTrackPick}
        onReplay={props.onReplay}
      />
    );
  }

  if (q.kind === 'py-pick') {
    return (
      <PinyinPick
        options={q.options}
        answer={q.answer}
        wrong={props.wrong}
        solvedIndex={done ? q.answer : null}
        onPick={props.onPickIndex}
        onReplay={props.onReplay}
      />
    );
  }

  // 识字：听音认字 / 看图选字
  const options = q.kind === 'char-icon' ? q.options.map((o) => o.ch) : q.options;
  return (
    <CharField
      options={options}
      wrong={props.wrongChars}
      solved={done ? q.char : null}
      {...(q.kind === 'char-icon'
        ? { iconPaths: q.options.find((o) => o.ch === q.char)?.paths ?? q.options[0].paths }
        : {})}
      onPick={props.onCharPick}
      onReplay={q.kind === 'char-sound' ? props.onReplay : null}
    />
  );
}
