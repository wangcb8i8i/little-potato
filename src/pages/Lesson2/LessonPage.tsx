import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { displaySyllable } from '@/learn/pinyin';
import { planLesson, retryFor, rng, type Item, type Screen } from '@/learn/lesson';
import type { Level } from '@/learn/levels/pinyin';
import { planCharLesson, retryChar, CHAR_BY_CH, type CharLevel } from '@/learn/charLesson';
import { planMathLesson, retryMath, type MathLevel } from '@/learn/mathLesson';
import { judgeConnect, judgePick, judgeSet } from '@/learn/judge';
import { dayKey, recordResult, shiftDay, unitKey, type Book } from '@/learn/progress';
import { playOrSpeak, playSequence, stopAudio } from '@/speech/clips';
import { cnNumber, localizeNumbers, mathSpeech } from '@/speech/numbers';
import { Bean } from '@/components/Bean';
import { FlowerBand, flowerSlots } from '@/components/Flowers';
import {
  BlendBoard,
  CharField,
  ComposePrompt,
  Ear,
  FamilyBoard,
  FillBoard,
  ModelPrompt,
  NumberPad,
  PickBoard,
  PlaceBoard,
  StepsBoard,
  TeachBoard,
  ToneBoard,
} from './items';

const PRAISE = ['对了', '真棒', '答对了', '好厉害'];

/** 每道题顶上那句话。孩子不认字，真正起作用的是同时念出来的题干音 */
function instructionOf(screen: Screen, isChar: boolean): string {
  if (screen.kind === 'teach') return '先看一遍，跟着读';
  switch (screen.item.kind) {
    case 'blend':
      return '听一听，把两块推到中间';
    case 'tone':
      return '听一听，标在哪、是第几声';
    case 'char-compose':
      return '这两块合起来是哪个字';
    case 'char-family':
      return '点出所有带这个偏旁的字';
    case 'char-find':
      return '听一听，是哪一个字';
    case 'math-steps':
      return '填两个数，先把前面的数凑成整十';
    case 'math-fill':
      return '在数字板上拿一个数放进去';
    case 'math-model':
      return '先听一句话，定用加还是用减';
    case 'math-place':
      return '把十位和个位分别填上';
    default:
      return isChar ? '听一听，是哪一个字' : '听一听，是哪一个';
  }
}

/** 一次课最多回炉几题：多了这趟就变成错题集中营 */
const RETRY_BUDGET = 3;

export type LessonLevel = Level | CharLevel | MathLevel;

type Props = {
  level: LessonLevel;
  book: Book;
  onBook: (book: Book) => void;
  onExit: () => void;
  muted: boolean;
};

type Phase = 'idle' | 'right' | 'wrong';

const poolOf = (level: LessonLevel) =>
  level.bank === 'char' ? (level as CharLevel).chars : level.bank === 'pinyin' ? (level as Level).pool : [];

export function LessonPage({ level, book, onBook, onExit, muted }: Props) {
  const today = dayKey();
  const seed = useRef(Math.floor(Math.random() * 1e6)).current;
  const rand = useRef(rng(seed + 7)).current;
  const isChar = level.bank === 'char';
  const isMath = level.bank === 'math';

  const plan = useMemo(
    () =>
      isChar
        ? planCharLesson(level as CharLevel, book, today, seed)
        : isMath
          ? planMathLesson(level as MathLevel, book, today, seed)
          : planLesson(level as Level, book, today, seed),
    // 只在开场排一次：中途换题会把已经答过的题重排
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [screens, setScreens] = useState<Screen[]>(plan.screens);
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [picked, setPicked] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [placeSlots, setPlaceSlots] = useState<(number | null)[]>([null, null]);
  const [opPick, setOpPick] = useState<'+' | '-' | null>(null);
  const [blend, setBlend] = useState<{ sm: string | null; ym: string | null }>({ sm: null, ym: null });
  const [tone, setTone] = useState<{ at: number | null; tone: number | null }>({ at: null, tone: null });
  const [bookState, setBookState] = useState<Book>(book);
  const [flowers, setFlowers] = useState(0);
  const [praise, setPraise] = useState('');
  const [done, setDone] = useState(false);

  const retried = useRef(new Map<string, number>());
  const retriesLeft = useRef(RETRY_BUDGET);
  const timers = useRef<number[]>([]);

  const judged = plan.judged;
  const slots = useMemo(() => flowerSlots(judged), [judged]);
  const screen = screens[at];

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
      stopAudio();
    },
    [],
  );

  const say = useCallback((text: string) => playOrSpeak(text, { muted }), [muted]);

  /**
   * 收尾要念的几块：只取能念的（拼音音节、汉字）。
   * 算术的单元是题号（carry20-2p9），既念不出也不是孩子认得的词，跳过。
   */
  const soonUnits = useMemo(
    () =>
      Object.entries(bookState.units)
        .filter(([, record]) => record.due <= shiftDay(today, 1))
        .flatMap(([key]) => {
          const [kind, id] = key.split(':');
          if (kind === 'char') return [{ text: id, speak: CHAR_BY_CH.get(id)?.speak ?? id }];
          if (kind === 'syl') {
            const speak = /[1-5]$/.test(id) ? id : `${id}1`;
            return [{ text: displaySyllable(speak), speak }];
          }
          return [];
        })
        .slice(0, 3),
    [bookState, today],
  );

  const speakOfItem = useCallback(
    (item: Item): string => {
      if (item.kind === 'math-fill' || item.kind === 'math-steps') return mathSpeech(item.a, item.op, item.b);
      if (item.kind === 'math-model') return localizeNumbers(item.text);
      if (item.kind === 'math-place') return cnNumber(item.value);
      return item.speak;
    },
    [],
  );

  useEffect(() => {
    setPhase('idle');
    setPicked(null);
    setChosen([]);
    setPicks([]);
    setPlaceSlots([null, null]);
    setOpPick(null);
    setBlend({ sm: null, ym: null });
    setTone({ at: null, tone: null });
    if (!screen) return;
    if (screen.kind === 'teach') say(screen.card.speak);
    else say(speakOfItem(screen.item));
  }, [at, screen, say, speakOfItem]);

  // 收尾的「明天再见」：一句固定台词 + 几个单元的朗读串，都是静态枚举过的音频
  useEffect(() => {
    if (!done || !soonUnits.length) return;
    playSequence(['明天还会见到这几块', ...soonUnits.map((unit) => unit.speak)], { muted });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const remember = useCallback(
    (unit: string, ok: boolean) => {
      const next = recordResult(bookState, unit, ok, today);
      setBookState(next);
      onBook(next);
    },
    [bookState, onBook, today],
  );

  /** 一次记多条（归族题要按每个字分别记对错，不能只记一个） */
  const rememberAll = useCallback(
    (entries: [string, boolean][]) => {
      let next = bookState;
      for (const [unit, ok] of entries) next = recordResult(next, unit, ok, today);
      setBookState(next);
      onBook(next);
    },
    [bookState, onBook, today],
  );

  const advance = useCallback(() => {
    setAt((i) => {
      if (i + 1 >= screens.length) {
        setDone(true);
        return i;
      }
      return i + 1;
    });
  }, [screens.length]);

  // 仅供自动化走过场：开发期把当前屏暴露出来，方便截图与答题
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__lesson = { at, screen, phase, done, flowers };
  }, [at, screen, phase, done, flowers]);

  const correct = useCallback(
    (unit: string) => {
      setPhase('right');
      setFlowers((n) => n + 1);
      const word = PRAISE[Math.floor(Math.random() * PRAISE.length)];
      setPraise(word);
      say(word);
      later(() => setPraise(''), 900);
      remember(unit, true);
      later(advance, 1000);
    },
    [advance, later, remember, say],
  );

  const wrong = useCallback(
    (unit: string, item: Item) => {
      setPhase('wrong');
      remember(unit, false);
      say('再试一次');

      // 回炉：同一次课里换一种形制再来，最多一次、最多三题。
      // 两次都没对，就交给下次课的第一题，不在这趟里死磕。
      const used = retried.current.get(unit) ?? 0;
      if (used === 0 && retriesLeft.current > 0) {
        retried.current.set(unit, 1);
        retriesLeft.current -= 1;
        const again = isChar
          ? retryChar(level as CharLevel, item, rand, `${item.id}-again`)
          : isMath
            ? retryMath(level as MathLevel, item, rand, `${item.id}-again`)
            : retryFor(level as Level, item as never, rand, `${item.id}-again`);
        setScreens((list) => {
          const next = [...list];
          next.splice(at + 1, 0, { kind: 'item', item: again, index: 0, retry: true });
          return next;
        });
      }
      later(advance, 1400);
    },
    [advance, at, isChar, isMath, later, level, rand, remember, say],
  );

  function judgeAndReport(item: Item, ok: boolean, unit: string) {
    if (ok) correct(unit);
    else wrong(unit, item);
  }

  function pickOption(value: string) {
    if (phase !== 'idle' || screen?.kind !== 'item') return;
    const item = screen.item;
    if (item.kind === 'pick') {
      setPicked(value);
      judgeAndReport(item, judgePick(value, item.answer).ok, item.unit);
    } else if (item.kind === 'char-find' || item.kind === 'char-compose') {
      setPicked(value);
      judgeAndReport(item, judgePick(value, item.answer).ok, item.unit);
    }
  }

  function pickBlend(side: 'sm' | 'ym', value: string) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'blend') return;
    const item = screen.item;
    const next = side === 'sm' ? { ...blend, sm: value } : { ...blend, ym: value };
    setBlend(next);
    if (!next.sm || !next.ym) return;
    judgeAndReport(item, judgeConnect([next.sm, next.ym], item.answer).ok, item.unit);
  }

  function pickTone(part: 'at' | 'tone', value: number) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'tone') return;
    const item = screen.item;
    const next = part === 'at' ? { ...tone, at: value } : { ...tone, tone: value };
    setTone(next);
    if (next.at === null || next.tone === null) return;
    judgeAndReport(item, next.at === item.answer.at && next.tone === item.answer.tone, item.unit);
  }

  function toggleFamily(ch: string) {
    if (phase !== 'idle') return;
    setChosen((list) => (list.includes(ch) ? list.filter((x) => x !== ch) : [...list, ch]));
  }

  /** 数字板点一下：按题类型决定放进哪个空，够了就判 */
  function pickNumber(value: number) {
    if (phase !== 'idle' || screen?.kind !== 'item') return;
    const item = screen.item;
    if (item.kind === 'math-place') {
      const next: (number | null)[] = placeSlots[0] === null ? [value, placeSlots[1]] : [placeSlots[0], value];
      setPlaceSlots(next);
      if (next[0] === null || next[1] === null) return;
      judgeAndReport(item, next[0] === item.tens && next[1] === item.ones, item.unit);
      return;
    }
    if (item.kind === 'math-model') {
      if (!opPick) return; // 先定运算
      const next = [value];
      setPicks(next);
      judgeAndReport(item, opPick === item.op && value === item.answer, item.unit);
      return;
    }
    if (item.kind === 'math-fill') {
      setPicks([value]);
      judgeAndReport(item, value === item.answer, item.unit);
      return;
    }
    if (item.kind === 'math-steps') {
      const next = [...picks, value];
      setPicks(next);
      if (next.length < 2) return;
      judgeAndReport(item, next[0] === item.steps[0] && next[1] === item.steps[1], item.unit);
    }
  }

  function pickOp(op: '+' | '-') {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'math-model') return;
    setOpPick(op);
  }

  function submitFamily() {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'char-family') return;
    const item = screen.item;
    const verdict = judgeSet(chosen, item.answer);
    // 每个字都单独记：点错的字和漏点的字，都是这个字还没认清
    rememberAll(
      item.options.map((ch) => [unitKey('char', ch), chosen.includes(ch) === item.answer.includes(ch)] as [string, boolean]),
    );
    if (verdict.ok) {
      setPhase('right');
      setFlowers((n) => n + 1);
      const word = PRAISE[Math.floor(Math.random() * PRAISE.length)];
      setPraise(word);
      say(word);
      later(() => setPraise(''), 900);
      later(advance, 1300);
    } else {
      setPhase('wrong');
      say('再试一次');
      later(advance, 1800);
    }
  }

  if (done) {
    return (
      <div className="play lesson2">
        <div className="play__sky">
          <div className="play__hill play__hill--a" />
          <div className="play__hill play__hill--b" />
        </div>
        <div className="finish">
          <Bean size={92} mood="happy" />
          <h2 className="finish__title">今天的草地在长花</h2>
          <FlowerBand slots={slots} shown={flowers} />
          <p className="finish__next">
            明天还会见到这几块：<b>{soonUnits.map((unit) => unit.text).join('、') || '新的内容'}</b>
          </p>
          <button type="button" className="finish__go" onClick={onExit}>
            回到目录
          </button>
        </div>
      </div>
    );
  }

  if (!screen) return null;

  const hint = instructionOf(screen, isChar);

  return (
    <div className={phase === 'wrong' ? 'play lesson2 is-oops' : 'play lesson2'}>
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
        <div className="play__cloud play__cloud--a" />
        <div className="play__cloud play__cloud--b" />
      </div>

      <div className="play__top">
        <div className="play__bean">
          <Bean size={44} mood={phase === 'right' ? 'happy' : phase === 'wrong' ? 'oops' : 'calm'} />
        </div>
        <span className="lesson2__name">{level.title}</span>
        <span className="play__grow" />
        <button type="button" className="play__exit" onClick={onExit}>
          今天先到这里
        </button>
      </div>

      <div className="play__body">
        <div className="stage-hint">{hint}</div>

        {screen.kind === 'teach' && (
          <>
            <TeachBoard card={screen.card} onHear={() => say(screen.card.speak)} />
            <button type="button" className="go-on" onClick={advance}>
              会了，往下
            </button>
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'pick' && (
          <>
            <PickBoard item={screen.item} picked={picked} onPick={pickOption} />
            <div className="ear-row">
              <Ear onTap={() => say(screen.item.kind === 'pick' ? screen.item.speak : '')} />
              {phase === 'wrong' && (
                <span className="answer-hint">
                  {screen.item.kind === 'pick' ? screen.item.answer : displaySyllable(`${(screen.item as never as { answer: string }).answer}1`)}
                </span>
              )}
            </div>
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'blend' && (
          <>
            <BlendBoard item={screen.item} sm={blend.sm} ym={blend.ym} onPick={pickBlend} />
            <div className="ear-row">
              <Ear onTap={() => say(screen.item.kind === 'blend' ? screen.item.speak : '')} />
              {phase === 'wrong' && (
                <span className="answer-hint">
                  {screen.item.kind === 'blend' ? displaySyllable(`${screen.item.answer}1`) : ''}
                </span>
              )}
            </div>
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'tone' && (
          <>
            <ToneBoard item={screen.item} at={tone.at} tone={tone.tone} onPick={pickTone} />
            <div className="ear-row">
              <Ear onTap={() => say(screen.item.kind === 'tone' ? screen.item.speak : '')} />
            </div>
          </>
        )}

        {screen.kind === 'item' && (screen.item.kind === 'char-find' || screen.item.kind === 'char-compose') && (
          <>
            {screen.item.kind === 'char-compose' && <ComposePrompt parts={screen.item.parts} />}
            <CharField
              options={screen.item.options}
              picked={picked}
              answer={screen.item.answer}
              onPick={pickOption}
            />
            <div className="ear-row">
              <Ear onTap={() => say(screen.item.kind === 'char-find' || screen.item.kind === 'char-compose' ? screen.item.speak : '')} />
            </div>
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'math-model' && (
          <>
            <ModelPrompt
              text={screen.item.text}
              op={opPick}
              onOp={pickOp}
              disabled={phase !== 'idle'}
            />
            {opPick && (
              <NumberPad options={screen.item.options} used={picks} onPick={pickNumber} disabled={phase !== 'idle'} />
            )}
            <div className="ear-row">
              <Ear onTap={() => say(screen.item.kind === 'math-model' ? localizeNumbers(screen.item.text) : '')} />
            </div>
          </>
        )}

        {screen.kind === 'item' && (screen.item.kind === 'math-fill' || screen.item.kind === 'math-steps') && (
          <>
            {screen.item.kind === 'math-steps' ? (
              <StepsBoard item={screen.item} filled={picks} />
            ) : (
              <FillBoard item={screen.item} filled={picks} />
            )}
            <NumberPad options={screen.item.options} used={picks} onPick={pickNumber} disabled={phase !== 'idle'} />
            <div className="ear-row">
              <Ear
                onTap={() =>
                  say(
                    screen.item.kind === 'math-fill' || screen.item.kind === 'math-steps'
                      ? mathSpeech(screen.item.a, screen.item.op, screen.item.b)
                      : '',
                  )
                }
              />
            </div>
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'math-place' && (
          <>
            <PlaceBoard slots={placeSlots} />
            <NumberPad options={screen.item.options} used={placeSlots.filter((x): x is number => x !== null)} onPick={pickNumber} disabled={phase !== 'idle'} />
            <div className="ear-row">
              <Ear onTap={() => say(screen.item.kind === 'math-place' ? cnNumber(screen.item.value) : '')} />
            </div>
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'char-family' && (
          <FamilyBoard
            radical={screen.item.radical}
            options={screen.item.options}
            chosen={chosen}
            onToggle={toggleFamily}
            onSubmit={submitFamily}
            done={phase !== 'idle'}
            answer={screen.item.answer}
          />
        )}

        <FlowerBand slots={slots} shown={flowers} />
        {praise && <div className="praise is-on">{praise}</div>}
      </div>
    </div>
  );
}

export { poolOf };
