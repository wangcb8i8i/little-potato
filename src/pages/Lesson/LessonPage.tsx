import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BLOCK_LABEL, buildSession } from '@/learn/quiz';
import type { Block, Question, SessionStats } from '@/learn/types';
import { stopSpeaking } from '@/speech/tts';
import { playOrSpeak } from '@/speech/clips';
import { playSfx } from '@/sound/sfx';
import { cnNumber, localizeNumbers, mathSpeech } from '@/speech/numbers';
import { ExitGlyph, PlayGlyph } from '@/components/Glyph';
import { Dial, PairSlots, ToneCurve, toneOf } from '@/components/Stage';
import { StationCard } from '@/components/Station';
import { Bean } from '@/components/Bean';
import { groupById, sessionAt } from '@/learn/content';
import { todayKey, type LessonDraft } from '@/learn/state';
import type { CharTally } from '@/learn/types';

type Props = {
  sessionNo: number;
  voiceUri: string | null;
  muted: boolean;
  /** 答错过的字，按错次排序：它们会挤进今天的复习位 */
  missed: string[];
  /** 上一次没做完的现场；次数对不上就忽略 */
  draft: LessonDraft | null;
  onDraft: (draft: LessonDraft | null) => void;
  onFinish: (stats: SessionStats) => void;
  onExit: (stats: SessionStats) => void;
};

export function CharIcon({ paths, size = 72 }: { paths: string[]; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

const PRAISE = ['对了', '真棒', '答对了', '好厉害'];

const INSTRUCTION: Record<string, string> = {
  'char-sound': '听一听，是哪一个字',
  'char-icon': '看这个字，选一张图',
  'char-teach': '先看一遍，跟着读',
  'py-form': '听一听，是哪一组字母',
  'py-pick': '听一听，是哪一个',
  'py-tone': '听一听，是第几声',
  'py-teach': '先看一遍，跟着读',
};

export function LessonPage({ sessionNo, voiceUri, muted, missed, draft, onDraft, onFinish, onExit }: Props) {
  const questions = useMemo(() => buildSession(sessionNo, missed), [sessionNo, missed]);
  const [queue] = useState<Question[]>(questions);
  /** 草稿只接着做自己的那一次：次数对不上就当没有 */
  const resume = draft && draft.n === sessionNo && draft.idx < questions.length ? draft : null;
  const [idx, setIdx] = useState(resume?.idx ?? 0);
  const [status, setStatus] = useState<'idle' | 'right' | 'wrong' | 'reveal'>('idle');
  const [attempts, setAttempts] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [stats, setStats] = useState({ correct: resume?.correct ?? 0, wrong: resume?.wrong ?? 0 });
  const [praise, setPraise] = useState('对了');
  /** 今天的收获：过手一个新字点亮一格（认一认不点亮，答题才点） */
  const [collected, setCollected] = useState<string[]>(resume?.collected ?? []);
  /** advance 在定时器里执行，闭包拿不到最新 state；收进 ref 才不会丢最后一格 */
  const collectedRef = useRef<string[]>(resume?.collected ?? []);
  const todayChars = useMemo(
    () => sessionAt(sessionNo).newGroups.flatMap((id) => groupById.get(id)?.chars ?? []),
    [sessionNo],
  );
  const [confirmExit, setConfirmExit] = useState(false);
  const startedAt = useRef(Date.now() - (resume?.seconds ?? 0) * 1000);
  const announced = useRef<string | null>(null);
  const firstBlock = useRef(true);
  const taught = useRef(new Set<string>());
  const timer = useRef<number | null>(null);
  /** 本次每个字的结果：这一次课里先攒在内存，结束或退出时交给 state 合进档案 */
  const tally = useRef<Record<string, CharTally>>(resume?.tally ?? {});
  /** 已经看过站牌的那几站：每站只在校一次 */
  const [stationSeen, setStationSeen] = useState<Block[]>([]);

  const bumpTally = useCallback((ch: string, what: 'seen' | 'hit' | 'miss') => {
    const day = todayKey();
    const prev = tally.current[ch] ?? { seen: 0, hit: 0, miss: 0, last: day };
    tally.current = { ...tally.current, [ch]: { ...prev, [what]: prev[what] + 1, last: day } };
  }, []);

  const current: Question | undefined = queue[idx];
  /** 当前这一站的站牌还没看过：先给站牌，再给题 */
  const atStation = Boolean(current) && !stationSeen.includes(current!.block);

  // 题目朗读永不被「提示音」设置静掉；夸奖、音效、小豆说话才走 muted
  const sayQuestion = useCallback(
    (text: string) => playOrSpeak(text, { voiceUri, muted: false, rate: 0.85 }),
    [voiceUri],
  );
  const sayPraise = useCallback(
    (text: string) => playOrSpeak(text, { voiceUri, muted, rate: 0.9 }),
    [voiceUri, muted],
  );

  /** 这一题过手的是否是今天的新字：答对、或第二次错被放过，都算认识过了 */
  const collectTarget = useCallback(
    (q: Question) => {
      const target = q.kind === 'char-sound' || q.kind === 'char-icon' ? q.char : null;
      if (!target || !todayChars.includes(target)) return;
      if (collectedRef.current.includes(target)) return;
      collectedRef.current = [...collectedRef.current, target];
      setCollected(collectedRef.current);
    },
    [todayChars],
  );

  useEffect(() => {
    if (!current || atStation) return;

    const speakQuestion = (q: Question) => {
      if (q.kind === 'math') {
        // 数字必须自己转成中文：TTS 会把 2 读成「两」、8 读成「bā」
        if (q.text) sayQuestion(localizeNumbers(q.text));
        return;
      }
      // 看图选字没有读音，其余题型一律把题目读出来：题面不能是哑的
      if (q.kind === 'char-icon') return;
      sayQuestion(q.speak);
    };

    // 每种题型第一次出现时用语音讲一遍做什么，之后不再重复
    const hint = INSTRUCTION[current.kind];
    if (hint && !taught.current.has(current.kind)) {
      taught.current.add(current.kind);
      sayQuestion(hint);
      const timerId = window.setTimeout(() => speakQuestion(current), 1700);
      return () => window.clearTimeout(timerId);
    }

    // 第一段不报段名：开始页那一下点击已经说过「第 N 次」，不能立刻被顶掉
    if (firstBlock.current) {
      firstBlock.current = false;
      announced.current = current.block;
      speakQuestion(current);
      return;
    }

    // 换段：先报段名，稍等一下再读题，否则报段名会把题目读音顶掉
    if (announced.current !== current.block) {
      announced.current = current.block;
      sayQuestion(BLOCK_LABEL[current.block]);
      const timerId = window.setTimeout(() => speakQuestion(current), 800);
      return () => window.clearTimeout(timerId);
    }

    speakQuestion(current);
  }, [current, atStation, sayQuestion]);

  // 站牌自己也说一句：报站名和读第一题由同一次点击接力，不让两段音频抢
  useEffect(() => {
    if (!atStation || !current) return;
    announced.current = current.block;
    const count = queue.filter((q) => q.block === current.block).length;
    sayQuestion(`${BLOCK_LABEL[current.block]}，${cnNumber(count)}题`);
  }, [atStation, current, queue, sayQuestion]);

  // 每推一题就把现场落一次：中途离开不再重做一题
  useEffect(() => {
    onDraft({
      n: sessionNo,
      block: current?.block ?? 'math',
      salt: 1,
      idx,
      collected: collectedRef.current,
      correct: stats.correct,
      wrong: stats.wrong,
      tally: tally.current,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
    });
  }, [idx, stats, sessionNo, onDraft]);

  useEffect(() => {
    if (!current) return;
    if (current.kind === 'char-teach' || current.kind === 'char-sound' || current.kind === 'char-icon') {
      bumpTally(current.char, 'seen');
    }
  }, [current, bumpTally]);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
    stopSpeaking();
  }, []);

  function finish() {
    // 做完了就消草稿：下次是新课
    onDraft(null);
    onFinish({
      correct: stats.correct,
      wrong: stats.wrong,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
      answered: stats.correct + stats.wrong,
      collected: collectedRef.current,
      tally: tally.current,
    });
  }

  function leave() {
    setConfirmExit(false);
    onExit({
      correct: stats.correct,
      wrong: stats.wrong,
      seconds: Math.round((Date.now() - startedAt.current) / 1000),
      answered: stats.correct + stats.wrong,
      partial: true,
      tally: tally.current,
    });
  }

  function advance() {
    setStatus('idle');
    setAttempts(0);
    setWrongPicks([]);
    if (idx + 1 >= queue.length) {
      finish();
      return;
    }
    setIdx(idx + 1);
  }

  function handlePick(optionIndex: number) {
    if (!current || current.kind === 'py-teach' || current.kind === 'char-teach') return;
    if (status !== 'idle' || wrongPicks.includes(optionIndex)) return;

    const right = optionIndex === current.answer;
    playSfx(right ? 'correct' : 'retry', { muted, reducedSound: false });

    if (current.kind === 'char-sound' || current.kind === 'char-icon') {
      bumpTally(current.char, right ? 'hit' : 'miss');
    }

    if (right) {
      setStatus('right');
      const word = PRAISE[Math.floor(Math.random() * PRAISE.length)];
      setPraise(word);
      setStats((s) => ({ ...s, correct: s.correct + 1 }));
      sayPraise(word);
      collectTarget(current);
      timer.current = window.setTimeout(advance, 1200);
      return;
    }

    setStats((s) => ({ ...s, wrong: s.wrong + 1 }));
    setWrongPicks((list) => [...list, optionIndex]);

    // 第一次错：只标出点错的那个，留在原地再试一次
    if (attempts === 0) {
      setAttempts(1);
      setStatus('wrong');
      sayPraise('再试一次');
      timer.current = window.setTimeout(() => setStatus('idle'), 1200);
      return;
    }

    // 第二次错：亮出正确答案、读一遍，然后放过；不再插回队尾
    setAttempts(2);
    setStatus('reveal');
    collectTarget(current);
    if (current.kind === 'math') sayQuestion(cnNumber(current.options[current.answer]));
    else if (current.kind !== 'char-icon') sayQuestion(current.speak);
    timer.current = window.setTimeout(advance, 1900);
  }

  function optionClassFor(index: number, kind?: 'icon' | 'char' | 'syllable'): string {
    const base = kind ? `lesson__option lesson__option--${kind}` : 'lesson__option';
    const answer = current && 'answer' in current ? current.answer : -1;
    if (wrongPicks.includes(index)) return `${base} is-wrong`;
    if (index === answer && (status === 'right' || status === 'reveal')) return `${base} is-right`;
    if (status === 'reveal') return `${base} is-dim`;
    return base;
  }

  if (!current) return null;

  const blockCount = queue.filter((q) => q.block === current.block).length;
  const blockIndex = queue.slice(0, idx + 1).filter((q) => q.block === current.block).length;
  // 空牌只在所有选项字母数相同时才画：否则牌数本身就等于答案的形状
  const pairArity =
    current.kind === 'py-form' && new Set(current.options.map((part) => part.split('+').length)).size === 1
      ? current.options[0].split('+').length
      : 0;
  const mood = status === 'right' ? 'happy' : status === 'wrong' || status === 'reveal' ? 'oops' : 'calm';

  return (
    <div className="lesson">
      <header className="lesson__bar">
        <span className="lesson__bean">
          <Bean size={50} mood={mood} />
        </span>
        <span className="lesson__segments" aria-label={BLOCK_LABEL[current.block]}>
          {(['math', 'pinyin', 'char'] as const).map((block) => (
            <i
              key={block}
              className={
                block === current.block
                  ? 'is-current'
                  : ['math', 'pinyin', 'char'].indexOf(block) < ['math', 'pinyin', 'char'].indexOf(current.block)
                    ? 'is-done'
                    : ''
              }
            />
          ))}
        </span>
        {/* 剩余量用题点，不用数字：孩子不认字，数字对他只是噪声 */}
        <span className="lesson__dots" aria-label={`第 ${blockIndex} 题，共 ${blockCount} 题`}>
          {Array.from({ length: blockCount }).map((_, i) => (
            <i
              key={i}
              className={
                i + 1 < blockIndex ? 'is-done' : i + 1 === blockIndex ? 'is-now' : ''
              }
            />
          ))}
        </span>
        <button type="button" className="lesson__exit" onClick={() => setConfirmExit(true)} aria-label="今天先到这里">
          <ExitGlyph />
        </button>
      </header>

      {atStation && (
        <StationCard
          block={current.block}
          count={blockCount}
          first={stationSeen.length === 0}
          onGo={() => setStationSeen((seen) => [...seen, current.block])}
        />
      )}

      <main className={atStation ? 'lesson__stage is-hidden' : 'lesson__stage'}>
        {current.kind === 'math' && (
          <div className="lesson__prompt">
            {current.text && <p className="lesson__text">{current.text}</p>}
            <p className="lesson__equation">
              {current.a} {current.op === '+' ? '+' : '−'} {current.b} = ?
            </p>
            <Dial
              size={68}
              onTap={() => playOrSpeak(mathSpeech(current.a, current.op, current.b), { voiceUri, muted, rate: 0.85 })}
            />
          </div>
        )}

        {current.kind === 'char-sound' && (
          <div className="lesson__prompt">
            <div className="soundcard">
              <Dial size={84} onTap={() => sayQuestion(current.speak)} />
            </div>
          </div>
        )}

        {(current.kind === 'py-form' || current.kind === 'py-pick' || current.kind === 'py-tone') && (
          <div className="lesson__prompt">
            <Dial onTap={() => sayQuestion(current.speak)} />
            {current.kind === 'py-form' && pairArity > 0 && <PairSlots count={pairArity} />}
          </div>
        )}

        {current.kind === 'char-icon' && (
          <div className="lesson__prompt">
            <p className="lesson__char">{current.char}</p>
          </div>
        )}

        {current.kind === 'py-teach' && (
          <div className="lesson__prompt">
            <button type="button" className="lesson__teach" onClick={advance} aria-label="下一个">
              <span className="lesson__teach-line">
                {current.parts}
                <i aria-hidden>→</i>
                <b>{current.display}</b>
              </span>
              <span className="lesson__teach-tip">点一下，看下一个</span>
            </button>
            <Dial size={52} onTap={() => sayQuestion(current.speak)} />
          </div>
        )}

        {current.kind === 'char-teach' && (
          <div className="lesson__prompt">
            <button type="button" className="lesson__teach" onClick={advance} aria-label="下一个">
              {current.paths && <CharIcon paths={current.paths} size={88} />}
              <span className="lesson__char">{current.char}</span>
              <span className="lesson__teach-tip">点一下，看下一个</span>
            </button>
            <Dial size={52} onTap={() => sayQuestion(current.speak)} />
          </div>
        )}

        {current.kind === 'py-tone' && (
          <div className="ladder">
            {current.options.map((opt, i) => (
              <div
                key={`${opt}-${i}`}
                className={status === 'reveal' && i !== current.answer ? 'ladder__col is-dim' : 'ladder__col'}
              >
                <ToneCurve tone={toneOf(current.speak, opt)} />
                <button
                  type="button"
                  className={optionClassFor(i)}
                  onClick={() => handlePick(i)}
                  disabled={status !== 'idle' || wrongPicks.includes(i)}
                >
                  {opt}
                </button>
              </div>
            ))}
          </div>
        )}

        {current.kind !== 'py-teach' && current.kind !== 'char-teach' && current.kind !== 'py-tone' && (
          <div className={current.kind === 'char-icon' ? 'lesson__options lesson__options--icons' : 'lesson__options'}>
            {current.kind === 'char-icon'
              ? current.options.map((opt, i) => (
                  <button
                    key={opt.ch}
                    type="button"
                    className={optionClassFor(i, 'icon')}
                    onClick={() => handlePick(i)}
                    disabled={status !== 'idle' || wrongPicks.includes(i)}
                  >
                    <CharIcon paths={opt.paths} />
                  </button>
                ))
              : current.kind === 'char-sound'
                ? current.options.map((opt, i) => (
                    <button
                      key={opt}
                      type="button"
                      className={optionClassFor(i, 'char')}
                      onClick={() => handlePick(i)}
                      disabled={status !== 'idle' || wrongPicks.includes(i)}
                    >
                      {opt}
                    </button>
                  ))
                : current.kind === 'py-pick'
                  ? current.options.map((opt, i) => (
                      <button
                        key={`${opt}-${i}`}
                        type="button"
                        className={optionClassFor(i, 'syllable')}
                        onClick={() => handlePick(i)}
                        disabled={status !== 'idle' || wrongPicks.includes(i)}
                      >
                        {opt}
                      </button>
                    ))
                  : current.options.map((opt, i) => (
                      <button
                        key={`${opt}-${i}`}
                        type="button"
                        className={optionClassFor(i)}
                        onClick={() => handlePick(i)}
                        disabled={status !== 'idle' || wrongPicks.includes(i)}
                      >
                        {opt}
                      </button>
                    ))}
          </div>
        )}
      </main>

      {todayChars.length > 0 && (
        <div className="lesson__tray" aria-label="今天的收获">
          {todayChars.map((ch) =>
            collected.includes(ch) ? (
              <span key={ch} className="lesson__slot is-got">
                {ch}
              </span>
            ) : (
              <span key={ch} className="lesson__slot" />
            ),
          )}
        </div>
      )}

      {/* 反馈已经长在选项上，这里只留给读屏器；视觉层不再弹底部徽章 */}
      <p className="lesson__sr" role="status" aria-live="polite">
        {status === 'right'
          ? praise
          : status === 'wrong'
            ? '再试一次'
            : status === 'reveal'
              ? '这是正确答案'
              : ''}
      </p>

      {confirmExit && (
        <div className="lesson__confirm" role="dialog" aria-label="今天先到这里">
          <button
            type="button"
            className="lesson__confirm-stay"
            onClick={() => setConfirmExit(false)}
            aria-label="继续做"
          >
            <PlayGlyph size={68} />
          </button>
          <button type="button" className="lesson__confirm-leave" onClick={leave} aria-label="今天到这里">
            <ExitGlyph size={30} />
          </button>
        </div>
      )}
    </div>
  );
}

