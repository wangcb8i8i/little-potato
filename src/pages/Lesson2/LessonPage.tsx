import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { displaySyllable } from '@/learn/pinyin';
import { planLesson, retryFor, retryScreen, rng, type Item, type Screen } from '@/learn/lesson';
import { sayBeatOf, type SayBeat } from '@/learn/sayBeat';
import { exitShown } from '@/learn/exit';
import { speakOfPart, type Level, type TeachCard } from '@/learn/levels/pinyin';
import { planCharLesson, retryChar, CHAR_BY_CH, strokesOf, type CharLevel } from '@/learn/charLesson';
import { letterStrokesOf } from '@/learn/levels/pinyin';
import { planMathLesson, planMathReview, retryMath, type MathLevel } from '@/learn/mathLesson';
import { planEnLesson, retryEn, enHint, type EnItem } from '@/learn/enPlan';
import { sceneOfText, type EnLevel } from '@/learn/enLevels';
import { judgeConnect, judgeOrder, judgePick, judgeSet } from '@/learn/judge';
import { narrowOf, NO_NARROW, type Narrow } from '@/learn/narrow';
import { appendSession, lastOf } from '@/learn/sessionLog';
import { parentLine } from '@/learn/summary';
import { monotone } from '@/learn/sequence';
import { planWordRounds, type TeachRound } from '@/learn/teachBack';
import {
  blendHint,
  buildHint,
  familyHint,
  FIND_OTHER,
  placeHint,
  soundsHint,
  stepsHint,
  syllableHint,
  TONE_TONE,
  toneHint,
} from '@/learn/feedback';
import { HINTS, SAY_HINT, TEACH_HINT, WRITE_HINT } from '@/learn/hints';
import pagesJson from '@/learn/data/pages.json';
import { dayKey, daysBetween, dueSoonOf, recordResult, unitKey, visitNo, type Book, type UnitKind } from '@/learn/progress';
import { isReviewId } from '@/learn/review';
import { playOrSpeak, playSequence, stopAudio, whenQuiet } from '@/speech/clips';
import * as sfx from '@/speech/sfx';
import { cnNumber, localizeNumbers, mathSpeech } from '@/speech/numbers';
import { Bean } from '@/components/Bean';
import { SpeakerGlyph } from '@/components/Glyph';
import { FlowerBand, flowerSlots, type Grow } from '@/components/Flowers';
import { LearnedStrip } from '@/components/LearnedStrip';
import {
  BlendBoard,
  BuildBoard,
  CharField,
  ComposePrompt,
  Ear,
  FamilyBoard,
  FillBoard,
  ModelPrompt,
  NumberPad,
  PickBoard,
  PlaceBoard,
  PlaceRevBoard,
  PairBoard,
  StepsBoard,
  TeachBoard,
  ToneBoard,
  ToneWordBoard,
  type Verdict,
} from './items';
import { TeachBack } from './TeachBack';
import { WriteBoard } from './WriteBoard';
import { EnHearBoard } from './EnHear';
import { EnSay } from './EnSay';

const PRAISE = ['对了', '真棒', '答对了', '好厉害'];

/** 每道题顶上那句话。孩子不认字，真正起作用的是同时念出来的题干音 */
function hintOf(item: Item): string {
  // 注音题的题面是「听一个词」，与别的选题题不是一句话
  if (item.kind === 'pick' && item.hint) return item.hint;
  // 反向位值那一题的动作就是「从数字板上拿一个数」，与填空同一句，不另造一句音频
  if (item.kind === 'math-place-rev') return HINTS['math-fill'];
  return HINTS[item.kind] ?? HINTS['char-find'];
}

function instructionOf(screen: Screen): string {
  return screen.kind === 'teach' ? TEACH_HINT : hintOf(screen.item);
}

/** 示范卡上的一块能不能念：汉字念字音，韵母/整体认读念音节，声母念呼读音 */
function speakOfPiece(part: string): string | null {
  const char = CHAR_BY_CH.get(part);
  if (char) return char.speak;
  return speakOfPart(part);
}

/**
 * 一张示范卡要念的顺序：先念块，再念合起来的结果。
 *
 * 只念结果等于先看答案不讲解——孩子听见的是「这是什么」，不是「它由什么组成」。
 * 算术卡的 speak 本来就是整句（八加二，凑成十），拆成数字反而把口诀念散了。
 *
 * 识字卡多一段：字念完，接它的词，每个词后头跟着一句它站得进去的话。
 * 词与句连着念，不是并列的两样东西——他要听见的是「这个字在这个词里、这个词用在这处」。
 */
function teachLine(card: TeachCard, isMath: boolean): string[] {
  if (isMath) return [card.speak];
  const pieces = card.parts.map(speakOfPiece).filter((speak): speak is string => !!speak);
  // 只读词本身：例句是「想多听一句」时点出来的，不该压在这一屏唯一的那一遍里
  const words = (card.words ?? []).map((word) => word.speak);
  const example = card.example ? [card.example] : [];
  const ways = (card.ways ?? []).map((way) => way.say);
  return [...pieces, card.speak, ...words, ...example, ...ways];
}

  /** 教屏上「可以往下」最晚什么时候出现：读得再长，也不能让屏上没有可点的东西 */
const TEACH_WAIT_MS = 4000;

/** 一次课最多回炉几题：多了这趟就变成错题集中营 */
const RETRY_BUDGET = 3;

/** 哪些题型的那句话可以再听一遍：题面是声音的都要，题面是形或算式的无物可重听 */
const REPLAYABLE = new Set([
  'pick', 'blend', 'tone', 'tone-word',
  'char-build', 'char-find', 'char-near', 'char-compose',
  'en-ear', 'en-turn',
  'math-steps', 'math-model', 'math-place', 'math-pair', 'math-fill',
]);

/**
 * 答对后多久出「往下」的箭头。
 *
 * 不是翻页时间——翻页由他点。三档里最长的花开要 0.9s，箭头不能早于它出现，
 * 否则他会一边看花一边错过箭头。
 */
const NEXT_ARROW_MS = 950;

/** 错音先响，人声后接：两个声音同时起会像坏掉的提示音 */
const WRONG_GAP = 120;

/**
 * 第一击之后，最多等这么久就把这一屏交还给他。
 *
 * 正常情况是「那句话说完」的那一刻（实测 1.28–2.24 秒，每句不一样）；
 * 这个上限只是兜底：音频队列万一不动了，也不能把孩子锁在屏上。
 */
const WRONG_BACK_MAX = 3000;

/** 第二次还错才教：先重念这道题，再演正确的那一下 */
const REREAD_DELAY = 500;

/** 回炉题隔几题再出：刚看完答案就重考，考的是刚记住的那一下，不是会不会 */
const RETRY_GAP = 3;

/** 语音念完之后多久算「想了一会儿」。全图唯一凭经验拍的数，按他实际反应改 */
const THINK_MS = 2500;

/** 想了这么久还没落手，豆子跟他一起想一下：短于这个数就成了催他 */
const THINK_WAIT_MS = 8000;
/** 「一起想」停留多久：只够被看见，不够变成表演 */
const THINK_SHOW_MS = 1800;

/** 梯子落下来的第一级要等他回过神：错音、豆子、诊断句都在抢这一刻 */
const LADDER_GAP = 320;
/** 两块之间的间隔：一级一级落，才看得出「范围在变小」 */
const LADDER_STEP = 280;
/** 他念完、豆子应一声之后，等这个数才出箭头 */
const HEARD_MS = 720;

/**
 * 数字板哪几张已经用掉了。
 *
 * 按「张」算而不是按「值」算：数位题要填十位与个位，11 与 66 两格是同一个数字，
 * 按值禁用会把第二张同桌的牌也锁掉，那两个空就再也填不下来。
 */
function spentOf(options: readonly number[], slots: readonly (number | null)[]): number[] {
  const taken = new Set<number>();
  const out: number[] = [];
  for (const value of slots) {
    if (value === null) continue;
    const at = options.findIndex((option, i) => option === value && !taken.has(i));
    if (at < 0) continue;
    taken.add(at);
    out.push(at);
  }
  return out;
}

/** 闪现题：字亮多久、拿掉之后空多久再摆候选。空档留给「刚才那个形」散掉 */
const FLASH_MS = 2000;
const FLASH_GAP = 450;

/** 他刚才是怎么答的。三档只决定「哪一类反应」，不决定好坏 */
type Tier = 'fast' | 'slow' | 'retry';

const GROWS: Record<Tier, Grow[]> = {
  fast: ['open', 'rise'],
  slow: ['layer', 'split'],
  retry: ['tilt', 'sink'],
};

export type LessonLevel = Level | CharLevel | MathLevel | EnLevel;

type Props = {
  level: LessonLevel;
  book: Book;
  onBook: (book: Book) => void;
  onExit: () => void;
  onNext: () => void;
  muted: boolean;
};

/** 每一关的一页词：收尾交出这一页，就是这一趟的产物 */
const PAGES = pagesJson as Record<string, { w: string; py?: string }[]>;

type Phase = 'idle' | 'right' | 'wrong' | 'replay' | 'oops';

export function LessonPage({ level, book, onBook, onExit, onNext, muted }: Props) {
  const today = dayKey();
  const seed = useRef(Math.floor(Math.random() * 1e6)).current;
  const rand = useRef(rng(seed + 7)).current;
  const isChar = level.bank === 'char';
  const isMath = level.bank === 'math';
  const isEn = level.bank === 'en';
  /** 进站时已经记过账，所以这一遍就是 1：演示卡只摆第一遍。复习课不是新关，没有教卡 */
  /** 复习课不教：复习考的是「还认不认得」，先讲再考就测不出还记不记得 */
  const canTeach = !isReviewId(level.id);

  const plan = useMemo(
    () =>
      isEn
        ? planEnLesson(level as EnLevel, book, today, seed, true)
        : isChar
          ? planCharLesson(level as CharLevel, book, today, seed, true)
          : isMath
            ? isReviewId(level.id)
              ? planMathReview(book, today, seed)
              : planMathLesson(level as MathLevel, book, today, seed, true)
            : planLesson(level as Level, book, today, seed, true),
    // 只在开场排一次：中途换题会把已经答过的题重排
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  /** 这一次的示范卡：要不要摆、什么时候摆，下面算；不摆也留着，随时能叫回来 */
  const ruleCards = useMemo(
    () => plan.screens.filter((screen): screen is Extract<Screen, { kind: 'teach' }> => screen.kind === 'teach'),
    [plan],
  );

  /**
   * 示范按「要不要」摆，不按「第几遍」摆。
   * 一关要进五六趟才算过，只讲第一遍等于默认第二趟起他还记得——而中间隔了好几天。
   */
  const teachWanted = useMemo(() => {
    if (!canTeach || !ruleCards.length) return false;
    if (visitNo(book, level.id) <= 1) return true;
    const last = lastOf(level.id);
    if (!last) return true;
    // ① 隔了两天以上：忘的可能性高 ② 上次错得多 ③ 这一趟考的题里有从没答对过的
    if (daysBetween(last.day, today) >= 2) return true;
    if (last.judged > 0 && last.wrong * 2 >= last.judged) return true;
    return plan.screens.some(
      (screen) => screen.kind === 'item' && !(book.units[screen.item.unit]?.right ?? 0),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [screens, setScreens] = useState<Screen[]>(
    teachWanted ? plan.screens : plan.screens.filter((screen) => screen.kind !== 'teach'),
  );
  /** 「再看一遍规则」每趟只开一次：反复开就成了绕开题目的一条路 */
  const [rulesShown, setRulesShown] = useState(teachWanted);
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('idle');
  const [picked, setPicked] = useState<string | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  /** 拼词：每个槽里的字；没填的是 undefined。拖到哪个槽就进哪个槽 */
  const [built, setBuilt] = useState<(string | null)[]>([]);
  /** 同一份槽位，读的时候用它：两次落手落在同一帧里时，闭包里的 built 还是旧的 */
  const builtRef = useRef<(string | null)[]>([]);
  /** 写槽位一律走这里：state 与 ref 同时更新，读的时候就不怕旧值 */
  const applyBuilt = useCallback((next: (string | null)[]) => {
    builtRef.current = next;
    setBuilt(next);
  }, []);
  const [picks, setPicks] = useState<number[]>([]);
  const [placeSlots, setPlaceSlots] = useState<(number | null)[]>([null, null]);
  const [opPick, setOpPick] = useState<'+' | '-' | null>(null);
  const [blend, setBlend] = useState<{ sm: string | null; ym: string | null }>({ sm: null, ym: null });
  const [tone, setTone] = useState<{ at: number | null; tone: number | null }>({ at: null, tone: null });
  /** 词里的第几声：他点的那个调；null 表示这一屏还没落手 */
  const [toneWord, setToneWord] = useState<number | null>(null);
  const [bookState, setBookState] = useState<Book>(book);
  const [flowers, setFlowers] = useState(0);
  const [grows, setGrows] = useState<Grow[]>([]);
  const [pose, setPose] = useState<'squint' | 'wide' | 'turn' | null>(null);
  /** 豆子这一下是哪种反应；reactNo 只是为了让同一档连着来两次也能重播动画 */
  const [reaction, setReaction] = useState<Tier | null>(null);
  const [reactNo, setReactNo] = useState(0);
  /** 答对之后：花演完了，箭头出来了，等他点 */
  const [nextReady, setNextReady] = useState(false);
  /** 答对之后那一拍：等他开口。它是纸上的第二拍，不扣着出口 */
  const [sayBeat, setSayBeat] = useState<SayBeat | null>(null);
  /** 他念完了、豆子应了一声：算式亮一下。算术那一拍没有可念的句子，只剩这一个回应 */
  const [heard, setHeard] = useState(false);
  /** 他在想：语音念完超过 THINK_SHOW_MS 还没有动作，豆子跟他一起想一下（一屏只一次） */
  const [think, setThink] = useState(false);
  /** 闪现回忆的时序：wait 等指令念完 → show 亮字 → gap 空一下 → hide 摆候选 */
  const [flash, setFlash] = useState<'wait' | 'show' | 'gap' | 'hide'>('hide');
  /** 第一击的梯子：下一屏之前一直留在场上 */
  const [narrow, setNarrow] = useState<Narrow>(NO_NARROW);
  /** 描红：写着哪一个字。一次课里同一个字只描一次 */
  const [write, setWrite] = useState<string | null>(null);
  const written = useRef(new Set<string>());
  /** 单题型关换不了题型，只能靠天色与一次停住换口气 */
  const [warm, setWarm] = useState(false);
  /** 教卡念完了：箭头才出来。念之前给按钮，孩子会直接跳过唯一要听的那一遍 */
  const [heardAll, setHeardAll] = useState(false);
  const [beat, setBeat] = useState(false);  const [praise, setPraise] = useState('');
  const [replayDone, setReplayDone] = useState(false);
  const [done, setDone] = useState(false);
  /** 中途按了「回草地」：不直接送回首页，先走一遍收尾 */
  const [leaving, setLeaving] = useState(false);
  /** 做完全部题之后的第三拍：他当老师教小土豆。空=这趟没东西可教，直接收尾 */
  const [teaching, setTeaching] = useState<TeachRound[] | null>(null);
  /** 豆子的实际尺寸：内容压到它身上时它自己缩小（场地 overflow:hidden，顶出去就真没了） */

  /** 题面区与题面本身：量「还差多少」用这两个盒子 */
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fitRef = useRef<HTMLDivElement | null>(null);
  const retried = useRef(new Map<string, number>());
  const retriesLeft = useRef(RETRY_BUDGET);
  const timers = useRef<number[]>([]);
  /** 一次屏只准推进一步：孩子双击那个下行键会直接跳过回炉那一题 */
  const advancing = useRef(false);
  /** 这一趟已经喊过一回了：重复应该变成「更熟」，不是「复读」 */
  const praised = useRef(false);
  /** 这一趟他自己拼出来的词：收尾读的就是这些，不是页面预设的三个 */
  const builtWords = useRef<string[]>([]);
  /** 同一份词的表，给它会的词那行用（ref 变了不会重画） */
  const [sessionWords, setSessionWords] = useState<string[]>([]);
  /** 飞向豆子的那一枚：起点与位移都是量出来的，落点才准 */
  const [fly, setFly] = useState<{ word: string; x: number; y: number; dx: number; dy: number } | null>(null);
  /** 它朝词扑过去的位移：两边在中途碰，不是让词飞到一个角落里 */
  const [meet, setMeet] = useState<{ x: number; y: number } | null>(null);
  /** 豆子这一下的动作：吞 / 欢 / 没接住。带计数——同一档连着来两次也要重放 */
  const [beanFx, setBeanFx] = useState<{ kind: 'gulp' | 'cheer' | 'miss'; n: number } | null>(null);
  /** 屏幕被"撞"一下：答对时整屏极轻地压一拍，重量感就从这来 */
  const [hit, setHit] = useState(0);
  /** 这一趟开口几次：英语只有这个量机器数得清，而它恰好就是这一科教的东西 */
  /** 这一趟读下来的一页：收尾屏与那句话只说这几个 */
  const pageNow = useRef<{ unit: string; text: string; speak: string }[]>([]);
  /** 这一屏错了几回：第一回让他自己改，第二回才教 */
  const struck = useRef(new Map<string, number>());
  /** 语音念完的那一刻：分级从这里起算 */
  const quietAt = useRef<number | null>(null);
  /** 「念完了」的令牌：换了屏、或者他又点了一遍听音，旧的计时就不能算数 */
  const quietToken = useRef(0);
  /** 交还屏幕的令牌：上一屏的等待不能追到下一屏去清他的落子 */
  const handToken = useRef(0);
  /** 开花的样子用独立的随机序列：与抽题共用一条会把回炉题型也扰动了 */
  const looks = useRef(rng(seed + 991)).current;
  /** 划梯子用独立的随机流：与抽题、开花分开，改哪一头都不会扰动另两头 */
  const narrowRand = useRef(rng(seed + 631)).current;
  /** 他这一下落的到底是哪一块：划梯子时要绕开它（划掉他刚点过的等于白划） */
  const tried = useRef<{ one?: string | null; sm?: string | null; ym?: string | null; tone?: number | null }>({});
  const grew = useRef<Grow[]>([]);
  /** 这一屏已经陪他想过一回了 */
  const thought = useRef(false);
  /** phase 的 ref 版：定时器里要问「他现在是不是还在想」 */
  const phaseRef = useRef<Phase>('idle');
  /** 这一趟错在哪一类（诊断句 → 次数）：收尾那句给家长的从这里挑第一个 */
  const hintTally = useRef(new Map<string, number>());
  const wrongCount = useRef(0);
  /** 真判过的题：同一题错两下只算一道，回炉屏不算（它本来就不进计划） */
  const judgedIds = useRef(new Set<string>());
  /** 这一趟插了几次回炉：屏数会因此变多，但不进分母 */
  const retryCount = useRef(0);
  /** 读一页里指认对了/错了几个：他真在听差别才拿得到花 */
  const pickRight = useRef(0);
  const pickWrong = useRef(0);
  /** 这一趟的痕迹只写一次：收尾屏会重绘好几次 */
  const logged = useRef(false);
  const lastTier = useRef<Tier | null>(null);

  const judged = plan.judged;
  /** 分母：开课时定下的记分题数。教卡与回炉都不进分母 */
  const planned = plan.judged;
  /** 实际摆出来的教卡：他后来又点「再看一遍」也算 */
  const taught = screens.filter((screen) => screen.kind === 'teach').length;
  const thin = useMemo(
    () => monotone(plan.screens.flatMap((s) => (s.kind === 'item' ? [s.item.kind] : []))),
    [plan],
  );
  const slots = useMemo(() => flowerSlots(judged + 3, seed), [judged, seed]);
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

  /**
   * 重新起算计时的起点。
   *
   * 换屏要起算；他点「再听一遍」也要——语音重放之后，那段时间不是他在犹豫，
   * 是他在听。不重新起算，一个听第二遍的孩子会被判成「想了一会儿」。
   */
  const armQuiet = useCallback(() => {
    const token = ++quietToken.current;
    quietAt.current = null;
    void whenQuiet().then(() => {
      if (quietToken.current !== token) return;
      quietAt.current = performance.now();
      // 他在想的时候豆子也在想。一屏只一次：反复动就成了催他
      if (thought.current) return;
      const id = window.setTimeout(() => {
        if (quietToken.current !== token || phaseRef.current !== 'idle') return;
        thought.current = true;
        setThink(true);
        later(() => setThink(false), THINK_SHOW_MS);
      }, THINK_WAIT_MS);
      timers.current.push(id);
    });
  }, [later]);

  const say = useCallback(
    (text: string) => {
      // 空的台词不是漏枚举：闪现、凑十、反向位值这三类本来就没有要念的题面
      if (!text) return;
      playOrSpeak(text, { muted });
      armQuiet();
    },
    [muted, armQuiet],
  );

  useEffect(() => {
    sfx.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  /** 这一趟是哪一科：收尾那句话只说这一科，全书共用的账不能串味 */
  const subjectKind: UnitKind = isChar ? 'char' : isMath ? 'math' : isEn ? 'en' : 'syl';

  /**
   * 收尾要念的几块：只取这一科里念得出的。
   * 算术的单元是题号（carry20-2p9），既念不出也不是孩子认得的词，跳过。
   */
  const soonUnits = useMemo(() => {
    const units = dueSoonOf(bookState, subjectKind, today).flatMap((id) => {
        if (subjectKind === 'char') return [{ text: id, speak: CHAR_BY_CH.get(id)?.speak ?? id }];
        if (subjectKind === 'syl') {
          const speak = /[1-5]$/.test(id) ? id : `${id}1`;
          return [{ text: displaySyllable(speak), speak }];
        }
        // 英语的到期单位是一句话：屏上不出英文，就给这一句所在的场合名。
        // 同一关的三句会一起到期，名字要去重——「见面、见面、见面」不是一句话
        if (subjectKind === 'en') return [{ text: sceneOfText(id) ?? id, speak: id }];
        return [];
      });
    if (subjectKind !== 'en') return units;
    // 场合名会重复：同一关的三句一起到期时，「明天还会见到」只该说一次这个场合
    const named = new Set<string>();
    return units.filter((unit) => (named.has(unit.text) ? false : (named.add(unit.text), true)));
  }, [bookState, subjectKind, today]);

  const speakOfItem = useCallback(
    (item: Item): string => {
      // 闪现题的题面是那个字的形：念出来就变成听音找字了
      if (item.kind === 'char-flash') return '';
      // 凑十找朋友只问一个空：念整道算式（八加五）会把题面念成另一道题
      if (item.kind === 'math-pair') return '';
      if (item.kind === 'math-fill' || item.kind === 'math-steps') return mathSpeech(item.a, item.op, item.b);
      if (item.kind === 'math-model') return localizeNumbers(item.text);
      if (item.kind === 'math-place') return cnNumber(item.value);
      // 反向位值：题面是那几捆十根与几根，念出来就把答案送出去了
      if (item.kind === 'math-place-rev') return '';
      return item.speak;
    },
    [],
  );

  /**
   * 描红与第二拍不叠：有笔顺的字走描红。那一拍的分量更重，两拍连着上会把一趟撑破。
   */
  function sayBeatFor(item: Item, trace: string | undefined): SayBeat | undefined {
    return trace ? undefined : sayBeatOf(item);
  }

  useEffect(() => {
    setPhase('idle');
    setPicked(null);
    setChosen([]);
    applyBuilt([]);
    setPicks([]);
    setPlaceSlots([null, null]);
    setOpPick(null);
    setBlend({ sm: null, ym: null });
    setTone({ at: null, tone: null });
    setToneWord(null);
    setReplayDone(false);
    setHeardAll(false);
    setPose(null);
    setReaction(null);
    setNextReady(false);
    setSayBeat(null);
    setNarrow(NO_NARROW);
    setWrite(null);
    tried.current = {};
    setHeard(false);
    setThink(false);
    setFlash('hide');
    thought.current = false;
    advancing.current = false;
    handToken.current += 1;
    if (!screen) return;
    // 先说要干什么，再念这道题本身：孩子不认字，任务句是他唯一能知道「这屏要干什么」的通道
    const hint = instructionOf(screen);
    if (screen.kind === 'teach') {
      playSequence([hint, ...teachLine(screen.card, isMath)], { muted });
    } else {
      // 英语的「说」教的是一轮对话：小豆先问（英文、再中文），再给要跟的那句（同样两遍）
      const exchange =
        screen.item.kind === 'en-say'
          ? [screen.item.ask, screen.item.askZh, speakOfItem(screen.item), screen.item.zh]
          : [speakOfItem(screen.item)];
      playSequence(
        [hint, ...exchange].filter((line): line is string => Boolean(line)),
        { muted },
      );
    }
    // 语音没念完他还没开始想：分级的计时起点是这一刻，不是屏幕出现那一下
    armQuiet();

    // 教屏与「说」屏的箭头都等声音念完才出来：念之前摆一个按钮，孩子会先点它、再听。
    // 但朗读最长能到十秒，屏上一直没有可点的东西，他会以为卡住了——四秒封顶
    if (screen.kind === 'teach' || (screen.kind === 'item' && screen.item.kind === 'en-say')) {
      const token = quietToken.current;
      void whenQuiet().then(() => {
        if (quietToken.current === token) setHeardAll(true);
      });
      later(() => {
        if (quietToken.current === token) setHeardAll(true);
      }, TEACH_WAIT_MS);
    }

    // 闪现回忆：等任务句念完再亮字。指令还没说完字就没了，等于没给
    if (screen.kind === 'item' && screen.item.kind === 'char-flash') {
      const token = quietToken.current;
      setFlash('wait');
      void whenQuiet().then(() => {
        if (quietToken.current !== token) return;
        setFlash('show');
        later(() => setFlash('gap'), FLASH_MS);
        later(() => setFlash('hide'), FLASH_MS + FLASH_GAP);
      });
    }
  }, [at, screen, isChar, speakOfItem, muted, armQuiet, later]);

  // 收尾的告别：走完的人听「明天还会见到这几块 + 那几块」，中途离开的人听「这次先到这里」
  useEffect(() => {
    if (!done && !leaving) return;
    if (leaving) {
      playOrSpeak('这次先到这里，明天接着来', { muted });
      return;
    }
    // 收尾先说这一页：它才是这趟留下来的东西
    if (pageNow.current.length) {
      playSequence(['今天你读下来这一页', ...pageNow.current.map((unit) => unit.speak)], { muted });
      return;
    }
    if (!soonUnits.length) return;
    playSequence(['明天还会见到这几块', ...soonUnits.map((unit) => unit.speak)], { muted });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, leaving]);

  // 离开时把还没触发的定时器全部作废：否则答错后那 1.4s 的翻页会追到收尾屏上
  // 单题型关的两个变换点：第 4 题之前天色变暖，第 7 题之前停一下、豆子看一眼
  useEffect(() => {
    if (!thin) return;
    const ordinal = screens.slice(0, at + 1).filter((s) => s.kind === 'item').length;
    if (ordinal >= 4) setWarm(true);
    if (ordinal !== 7) return;
    setBeat(true);
    const id = window.setTimeout(() => setBeat(false), 1200);
    return () => window.clearTimeout(id);
  }, [at, thin, screens]);

  useEffect(() => {
    if (!leaving) return;
    for (const id of timers.current) window.clearTimeout(id);
    timers.current = [];
  }, [leaving]);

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

  /** 教成一回：草地照样开花。花的样子在六种里随机——这一档不分快慢对错 */
  const bloom = useCallback(() => {
    const options: Grow[] = ['open', 'rise', 'layer', 'split', 'tilt', 'sink'];
    const last = grew.current[grew.current.length - 1];
    let grow = options[Math.floor(looks() * options.length)];
    if (grow === last) grow = options[(options.indexOf(grow) + 1) % options.length];
    grew.current.push(grow);
    setGrows([...grew.current]);
    setFlowers((n) => n + 1);
    later(sfx.bloom, 120);
  }, [later, looks]);

  /** 规则不是第一趟的专利：忘了就把它叫回来，看完接着做刚才那道题 */
  const showRules = useCallback(() => {
    if (!canTeach || rulesShown || !ruleCards.length) return;
    setRulesShown(true);
    setScreens((list) => [...list.slice(0, at), ...ruleCards, ...list.slice(at)]);
  }, [at, canTeach, ruleCards, rulesShown]);

  const advance = useCallback(() => {
    if (advancing.current) return;
    advancing.current = true;
    if (at + 1 < screens.length) {
      setAt(at + 1);
      return;
    }
    // 最后一题做完了：有东西可读就先进第三拍，没东西就直接收尾。
    // 识字读的是他这一趟真拼出来的词——预设的那三个不是他的成品
    // 英语的第三拍读的是这一趟真的做过的那几句，不是预设的三句
    // 英语没有第三拍：它的「说」就在课里，收尾只是把次数交出来
    const rounds = isEn
      ? []
      : planWordRounds(
          level.bank === 'char' ? builtWords.current.map((w) => ({ w })) : (PAGES[level.id] ?? []),
          rand,
          level.bank === 'pinyin',
        );
    if (rounds.length) {
      pageNow.current = rounds.map((round) => round.unit);
      setTeaching(rounds);
    } else {
      setDone(true);
    }
  }, [at, isEn, level, rand, screens]);

  // 仅供自动化走过场：开发期把当前屏暴露出来，方便截图与答题
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    (window as unknown as Record<string, unknown>).__lesson = {
      at,
      screen,
      phase,
      done,
      flowers,
      // 语音念完的时刻：分级从这里起算，走过场时也能看出来它有没有设上
      get quietAt() {
        return quietAt.current;
      },
      get pose() {
        return pose;
      },
      get tier() {
        return lastTier.current;
      },
    };
  }, [at, screen, phase, done, flowers, pose]);

  /**
   * 答错后的重演：把他填的清掉，只走一遍正确的那条路。
   *
   * 灌回的是同一套 state，所以画板自己会画出「正确的那一下」，没有第二套组件。
   * 演完停住等孩子点，不用定时器翻页——他看没看清只有他知道；回炉题紧跟在这一屏后面。
   */
  const startReplay = useCallback(
    (item: Item) => {
      setPhase('replay');
      setPicked(null);
      setChosen([]);
      setPicks([]);
      setPlaceSlots([null, null]);
      setOpPick(null);
      setBlend({ sm: null, ym: null });
      setTone({ at: null, tone: null });

      if (item.kind === 'blend') {
        // 拼合本身就是「两块撞成一个」，拆成三拍：先声母、再相撞、最后出声
        later(() => setBlend({ sm: item.answerSm, ym: null }), 300);
        later(() => {
          setBlend({ sm: item.answerSm, ym: item.answerYm });
          say(item.speak);
        }, 1000);
        later(() => setReplayDone(true), 1700);
        return;
      }

      if (item.kind === 'math-steps') {
        later(() => setPicks([item.steps[0]]), 350);
        later(() => {
          setPicks(item.steps);
          say(mathSpeech(item.a, item.op, item.b));
        }, 950);
        later(() => setReplayDone(true), 1500);
        return;
      }

      later(() => {
        switch (item.kind) {
          case 'tone':
            setTone({ at: item.answer.at, tone: item.answer.tone });
            break;
          case 'char-family':
            setChosen(item.answer);
            break;
          case 'char-build':
            applyBuilt([...item.chars]);
            break;
          case 'math-place':
            setPlaceSlots([item.tens, item.ones]);
            break;
          case 'math-fill':
            setPicks([item.answer]);
            break;
          case 'math-pair':
            setPicks([item.answer]);
            break;
          case 'math-model':
            setOpPick(item.op);
            setPicks([item.answer]);
            break;
          case 'char-sound':
            setChosen(item.answer);
            break;
          case 'math-place-rev':
            setPicks([item.value]);
            break;
          case 'tone-word':
            setToneWord(item.answer);
            break;
          // 说那一屏没有答案可揭：它本来就不判对错
          case 'en-say':
            break;
          default:
            setPicked(item.answer);
        }
        say(speakOfItem(item));
      }, 400);
      later(() => setReplayDone(true), 1300);
    },
    [later, say, speakOfItem],
  );

  /** 只有第一朵花配得上口号；后面的安静长花 */
  const celebrate = useCallback(() => {
    if (praised.current) return;
    praised.current = true;
    const word = PRAISE[Math.floor(Math.random() * PRAISE.length)];
    setPraise(word);
    say(word);
    later(() => setPraise(''), 900);
  }, [later, say]);

  /**
   * 「再听一遍」要念的是**整道题**：红框那句指令 + 题面。
   *
   * 指令只在进入这一屏时念过一次，之后再也没有入口——孩子不认字，
   * 那句是他唯一知道「这一屏要干什么」的通道，丢了就只能猜。
   */
  const speakQuestion = useCallback(
    (item: Item) => {
      playSequence([hintOf(item), speakOfItem(item)].filter(Boolean), { muted });
      armQuiet();
    },
    [armQuiet, isChar, muted, speakOfItem],
  );

  /**
   * 把这一屏原样交还给他：他的落子清掉，题目不动。
   *
   * 错一次就揭晓答案，等于把「想一下」这一步从中间抽走——他会学会等你先给答案。
   */
  /** 记下一个成品词，回这一趟已有几个（本子靠它决定印几行、翻几页） */
  const rememberWord = useCallback((word: string) => {
    if (!builtWords.current.includes(word)) {
      builtWords.current.push(word);
      setSessionWords([...builtWords.current]);
    }
    return builtWords.current.length;
  }, []);

  const playBeanFx = useCallback((kind: 'gulp' | 'cheer' | 'miss') => {
    setBeanFx((prev) => ({ kind, n: (prev?.n ?? 0) + 1 }));
  }, []);

  const screenHit = useCallback(() => {
    setHit((n) => n + 1);
    later(() => setHit((n) => n - 1), 200);
  }, [later]);

  /** 把这一枚词从槽里送到豆子嘴边：位置现量，屏幕大小不同也落在它身上 */
  const flyToBean = useCallback(
    (word: string) => {
      const from = document.querySelector('.build')?.getBoundingClientRect();
      const to = document.querySelector('.play__bean')?.getBoundingClientRect();
      if (!from || !to) return;
      const x = from.left + from.width / 2;
      const y = from.top + from.height / 2;
      const dx = to.left + to.width / 2 - x;
      const dy = to.top + to.height / 2 - y;
      // 词飞到底：它站在地上，不该为了接一口食跳起来；换成它抬一下身子去接
      setFly({ word, x, y, dx, dy });
      setMeet({ x: 0, y: -14 });
      later(() => setFly(null), 640);
      later(() => setMeet(null), 760);
    },
    [later],
  );

  const giveBack = useCallback(() => {
    setPicked(null);
    setChosen([]);
    applyBuilt([]);
    setPicks([]);
    setPlaceSlots([null, null]);
    setOpPick(null);
    setBlend({ sm: null, ym: null });
    setTone({ at: null, tone: null });
    setToneWord(null);
    setPhase('idle');
  }, []);

  /**
   * 说完就交还：不等固定毫秒数。
   *
   * 六句诊断实测 1.28–2.24 秒，一个常数只能覆盖其中一半——
   * 短了就抢话（他一边听一边点），长了就是白等。
   */
  const giveBackWhenQuiet = useCallback(() => {
    const token = ++handToken.current;
    void Promise.race([
      whenQuiet(),
      new Promise((resolve) => window.setTimeout(resolve, WRONG_BACK_MAX)),
    ]).then(() => {
      if (handToken.current === token) giveBack();
    });
  }, [giveBack]);

  /**
   * 他念完了（或不想念）：点那一块，小土豆把这一句念回去。
   *
   * 念回去不是为了纠正（没有语音识别），是给他一个能对上的一把尺子。
   * 出口不等这一下——他在这儿能得到回应，但他想去下一屏，从箭头走就是了。
   */
  const sayIt = useCallback(() => {
    const beat = sayBeat;
    if (!beat) return;
    if (!beat.speak) {
      // 算术这一拍没有可念的句子：豆子念不出来，但「他念了」这件事得有个回声。
      // 牌再亮一下就收，不是判对错，只是「我在听」。
      setHeard(true);
      sfx.heard();
      later(() => {
        setHeard(false);
        setSayBeat(null);
        setNextReady(true);
      }, HEARD_MS);
      return;
    }
    setSayBeat(null);
    const token = ++handToken.current;
    say(beat.speak);
    void whenQuiet().then(() => {
      if (handToken.current === token) setNextReady(true);
    });
  }, [say, sayBeat, later]);

  /**
   * 第二次还错：这才教。
   *
   * 重念这道题再揭晓——识字与拼音的题面只有声音（屏幕上是待选的字），
   * 声音一过题目就没了。不重念，他连「刚才问的是什么」都记不住，只能盲猜。
   * 题面与答案不同时起：同时发生的话，「问题」和「答案」会一起涌进来。
   */
  const teachAgain = useCallback(
    (item: Item) => {
      later(() => {
        say(speakOfItem(item));
        void whenQuiet().then(() => later(() => startReplay(item), 250));
      }, REREAD_DELAY);
    },
    [later, say, speakOfItem, startReplay],
  );

  /** 回炉：同一单元换一种形制，隔几题再出 */
  const scheduleRetry = useCallback(
    (item: Item) => {
      if (retried.current.has(item.unit) || retriesLeft.current <= 0) return;
      retried.current.set(item.unit, 1);
      retriesLeft.current -= 1;
      retryCount.current += 1;
      const again = isEn
        ? retryEn(level as EnLevel, item as EnItem, rand, `${item.id}-again`)
        : isChar
        ? retryChar(level as CharLevel, item, rand, `${item.id}-again`)
        : isMath
          ? retryMath(level as MathLevel, item, rand, `${item.id}-again`)
          : retryFor(level as Level, item as never, rand, `${item.id}-again`);
      setScreens((list) => {
        const next = [...list];
        next.splice(Math.min(at + RETRY_GAP, next.length), 0, retryScreen(again));
        return next;
      });
    },
    [at, isChar, isEn, isMath, level, rand],
  );

  /** 他刚才是怎么答的：错过之后才对 > 快慢 */
  const gradeOf = useCallback((unit: string): Tier => {
    if (retried.current.has(unit)) return 'retry';
    const quiet = quietAt.current;
    if (quiet === null) return 'fast';
    return performance.now() - quiet < THINK_MS ? 'fast' : 'slow';
  }, []);

  /**
   * 答对之后的整个世界。三科、十个题型共用这一处——归族题原先复制了一份，
   * 时长因此分裂成 1000 / 1300 两套。
   */
  /**
   * 答对之后要不要让他描一笔。只在有笔顺数据的字上摆——没数据宁可不写，也不教错笔顺。
   */
  const writeOf = useCallback((item: Item): string | undefined => {
    // 拼音那一侧：标调题写完那个调号，拼读题写完那个声母——四线格里一笔一笔跟着走
    if (item.kind === 'tone') {
      const mark = ['ˉ', 'ˊ', 'ˇ', 'ˋ'][item.answer.tone - 1];
      if (!letterStrokesOf(mark) || written.current.has(mark)) return undefined;
      written.current.add(mark);
      return mark;
    }
    if (item.kind === 'blend') {
      const sm = item.answerSm;
      if (!sm || !letterStrokesOf(sm) || written.current.has(sm)) return undefined;
      written.current.add(sm);
      return sm;
    }
    if (item.kind !== 'char-find' && item.kind !== 'char-compose') return undefined;
    if (!strokesOf(item.ch) || written.current.has(item.ch)) return undefined;
    written.current.add(item.ch);
    return item.ch;
  }, []);

  const showRight = useCallback(
    (unit: string, beat?: SayBeat, trace?: string) => {
      const tier = gradeOf(unit);
      lastTier.current = tier;
      const options = GROWS[tier];
      const last = grew.current[grew.current.length - 1];
      let grow = options[Math.floor(looks() * options.length)];
      // 连着两朵长得一模一样，就是把「随机」又变回了「固定」
      if (options.length > 1 && grow === last) grow = options[(options.indexOf(grow) + 1) % options.length];
      grew.current.push(grow);
      setGrows([...grew.current]);

      if (tier === 'slow') {
        setPose('squint');
        later(() => setPose('wide'), 300);
      } else if (tier === 'retry') {
        setPose('turn');
        later(() => setPose(null), 350);
      } else {
        setPose(null);
      }

      setReaction(tier);
      setReactNo((n) => n + 1);
      setPhase('right');
      setFlowers((n) => n + 1);
      celebrate();
      sfx.right();
      // 花开的那一声要落在花长出来之后，早于它就成了「对的音效」而不是「花开的声音」
      later(sfx.bloom, 150);
      // 花开完之后才放出：出口与花开不抢同一个瞬间。
      // 出口不问他做没做第二拍——第二拍是纸上的内容，不是钥匙
      later(() => {
        if (trace) {
          setWrite(trace);
          say(WRITE_HINT);
          return;
        }
        if (beat) setSayBeat(beat);
        setNextReady(true);
      }, NEXT_ARROW_MS);
    },
    [celebrate, gradeOf, later, looks, say],
  );

  const correct = useCallback(
    (unit: string, untracked = false, beat?: SayBeat, trace?: string) => {
      if (!untracked) remember(unit, true);
      showRight(unit, beat, trace);
    },
    [remember, showRight],
  );

  /**
   * 一击与二击共用的一段：错一下只是错一下，错两下才值得停下来教。
   *
   * @param hint 诊断句（缺声母/韵母、标调位置/声调、第几步）；没有就不说
   */
  const makeNarrow = useCallback(
    (item: Item): Narrow => narrowOf(item, narrowRand, tried.current),
    [narrowRand],
  );

  const strike = useCallback(
    (item: Item, hint: string | null, echo?: string[]) => {
      sfx.wrong();
      wrongCount.current += 1;
      // 没给诊断的那几处统一记在「再试一次」名下：给家长的那句话总能指个方向
      const mark = hint ?? '再试一次';
      hintTally.current.set(mark, (hintTally.current.get(mark) ?? 0) + 1);

      const strikes = (struck.current.get(item.id) ?? 0) + 1;
      struck.current.set(item.id, strikes);

      if (strikes === 1) {
        // 梯子分两级落下：一下子全变灰，等于没发生——他这会儿眼睛在豆子身上、
        // 耳朵在错音上，而诊断句紧接着就起。落得早一点、慢一点，才看得见「范围在变小」
        const ladder = makeNarrow(item);
        setNarrow(NO_NARROW);
        const first = { one: ladder.one.slice(0, 1), sm: ladder.sm.slice(0, 1), ym: ladder.ym.slice(0, 1), tone: ladder.tone.slice(0, 1) };
        later(() => setNarrow(first), LADDER_GAP);
        later(() => setNarrow(ladder), LADDER_GAP + LADDER_STEP);
        // oops 只是豆子和音效：板子锁住但不判对错，答案是第二击的事
        setPhase('oops');
        playBeanFx('miss');
        later(() => {
          // 拼词错的那一下，豆子念的是他自己拼出来的东西——那是他的成品，不是提示
          if (echo && echo.length) playSequence(echo, { muted });
          else say(hint ?? '再试一次');
          giveBackWhenQuiet();
        }, WRONG_GAP);
        return;
      }

      setPhase('wrong');
      scheduleRetry(item);
      teachAgain(item);
    },
    [giveBackWhenQuiet, later, makeNarrow, muted, playBeanFx, say, scheduleRetry, teachAgain],
  );

  const wrong = useCallback(
    (unit: string, item: Item, hint: string | null, untracked: boolean, echo?: string[]) => {
      if (!untracked) remember(unit, false);
      strike(item, hint, echo);
    },
    [remember, strike],
  );

  function judgeAndReport(item: Item, ok: boolean, unit: string, hint: string | null = null) {
    const untracked = screen?.kind === 'item' && Boolean(screen.untracked);
    // 只有计划里的题进分母：回炉屏是课后补的一下，插几次都不改变这一趟的题数
    if (!untracked) judgedIds.current.add(item.id);
    if (!ok) {
      wrong(unit, item, hint, untracked);
      return;
    }
    // writeOf 会占掉这个字（一次课里只描一次）：它只能被问一次
    const trace = writeOf(item);
    correct(unit, untracked, sayBeatFor(item, trace), trace);
  }

  function pickOption(value: string) {
    if (phase !== 'idle' || screen?.kind !== 'item') return;
    const item = screen.item;
    if (item.kind === 'en-ear' || item.kind === 'en-turn') {
      setPicked(value);
      tried.current = { one: value };
      // 差一个音就说差哪个音；差一个场合就说这话不是这时候说的
      judgeAndReport(item, judgePick(value, item.answer).ok, item.unit, enHint(item, value));
      return;
    }
    if (item.kind !== 'pick' && item.kind !== 'char-find' && item.kind !== 'char-flash' && item.kind !== 'char-near' && item.kind !== 'char-compose') return;
    setPicked(value);
    tried.current = { one: value };
    // 听音选音节：差在开头那块还是后面那块；选字：他点的是另一个字，读的自然不是题面这个音
    const hint = item.kind === 'pick' ? syllableHint(value, item.answer) : FIND_OTHER;
    judgeAndReport(item, judgePick(value, item.answer).ok, item.unit, hint);
  }

  function pickBlend(side: 'sm' | 'ym', value: string) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'blend') return;
    const item = screen.item;
    const next = side === 'sm' ? { ...blend, sm: value } : { ...blend, ym: value };
    setBlend(next);
    if (!next.sm || !next.ym) return;
    tried.current = { sm: next.sm, ym: next.ym };
    const answer = { sm: item.answerSm, ym: item.answerYm };
    judgeAndReport(
      item,
      judgeConnect([next.sm, next.ym], item.answer).ok,
      item.unit,
      blendHint({ sm: next.sm, ym: next.ym }, answer),
    );
  }

  function pickToneWord(value: number) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'tone-word') return;
    const item = screen.item;
    setToneWord(value);
    tried.current = { tone: value };
    judgeAndReport(item, value === item.answer, item.unit, value === item.answer ? null : TONE_TONE);
  }

  function pickTone(part: 'at' | 'tone', value: number) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'tone') return;
    const item = screen.item;
    const next = part === 'at' ? { ...tone, at: value } : { ...tone, tone: value };
    setTone(next);
    if (next.at === null || next.tone === null) return;
    tried.current = { tone: next.tone };
    judgeAndReport(
      item,
      next.at === item.answer.at && next.tone === item.answer.tone,
      item.unit,
      toneHint({ at: next.at, tone: next.tone }, item.answer),
    );
  }

  /** 槽都填满了就判 */
  const judgeBuild = useCallback(
    (next: (string | null)[]) => {
      if (!screen || screen.kind !== 'item' || screen.item.kind !== 'char-build') return;
      const item = screen.item;
      if (!item.chars.every((_, i) => next[i])) return;
      const filled = next.map((ch) => ch as string);
      const ok = judgeOrder(filled, item.chars).ok;
      const untrackedNow = Boolean(screen.untracked);
      // 两个字一起记：拼对了说明两个都认得，拼错了说明至少有一个不认
      if (!untrackedNow) {
        rememberAll(item.chars.map((c) => [unitKey('char', c), ok] as [string, boolean]));
      }
      if (ok) {
        correct(item.unit, untrackedNow);
        const count = rememberWord(item.speak) ?? 0;
        // 撞开 → 飞过去 → 它吞下去 → 它把这个词念出来。
        // 全部收在 950ms 里（箭头本来就等到那时才出），一趟课不会因此变长
        sfx.clack();
        flyToBean(item.speak);
        later(() => {
          sfx.gulp();
          playBeanFx('gulp');
          screenHit();
        }, 300);
        later(() => say(item.speak), 640);
        // 每三个词一个更亮的落点：叠一个和弦，它跳起来转半圈
        if (count > 0 && count % 3 === 0) {
          later(sfx.resolve, 720);
          later(() => playBeanFx('cheer'), 780);
        }
        return;
      }
      // 错的成品也念出来：他听见自己造的那个词，比听一句「再试一次」有用
      const echo = filled.map((c) => CHAR_BY_CH.get(c)?.speak ?? '').filter(Boolean);
      wrong(item.unit, item, buildHint(filled, item.chars), untrackedNow, echo);
    },
    [correct, flyToBean, later, playBeanFx, rememberAll, rememberWord, screen, screenHit, say, wrong],
  );

  /** 把字放进某个槽；同一个字已经在别的槽里就搬过来 */
  function putSlot(ch: string, index: number) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'char-build') return;
    const width = screen.item.chars.length;
    if (index < 0 || index >= width) return;
    const next: (string | null)[] = Array.from({ length: width }, (_, i) => builtRef.current[i] ?? null);
    const from = next.indexOf(ch);
    if (from >= 0) next[from] = null;
    next[index] = ch;
    applyBuilt(next);
    sfx.seat();
    judgeBuild(next);
  }

  /** 点一下字牌：填进第一个空槽 */
  function fillNext(ch: string) {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'char-build') return;
    const width = screen.item.chars.length;
    const next: (string | null)[] = Array.from({ length: width }, (_, i) => builtRef.current[i] ?? null);
    if (next.includes(ch)) return;
    const empty = next.findIndex((slot) => !slot);
    if (empty < 0) return;
    next[empty] = ch;
    applyBuilt(next);
    sfx.seat();
    judgeBuild(next);
  }

  /** 点槽里的字：拿回托盘 */
  function removeSlot(index: number) {
    if (phase !== 'idle') return;
    if (!builtRef.current[index]) return;
    const next = [...builtRef.current];
    next[index] = null;
    applyBuilt(next);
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
      // 先按「他点的是哪一位」放：点 6 就是想让六站个位。只有两个空都对应不上（或两个值相等）才按顺序填
      const wantTens = placeSlots[0] === null && value === item.tens && item.tens !== item.ones;
      const wantOnes = placeSlots[1] === null && value === item.ones && item.tens !== item.ones;
      const toTens = wantTens || (!wantOnes && placeSlots[0] === null);
      const next: (number | null)[] = toTens ? [value, placeSlots[1]] : [placeSlots[0], value];
      setPlaceSlots(next);
      if (next[0] === null || next[1] === null) return;
      tried.current = { one: String(next[0]) };
      judgeAndReport(
        item,
        next[0] === item.tens && next[1] === item.ones,
        item.unit,
        placeHint([next[0] ?? -1, next[1] ?? -1], item.tens, item.ones),
      );
      return;
    }
    if (item.kind === 'math-model') {
      if (!opPick) return; // 先定运算
      const next = [value];
      setPicks(next);
      tried.current = { one: String(value) };
      judgeAndReport(item, opPick === item.op && value === item.answer, item.unit);
      return;
    }
    if (item.kind === 'math-pair') {
      setPicks([value]);
      tried.current = { one: String(value) };
      judgeAndReport(item, value === item.answer, item.unit);
      return;
    }
    if (item.kind === 'math-fill') {
      setPicks([value]);
      tried.current = { one: String(value) };
      judgeAndReport(item, value === item.answer, item.unit);
      return;
    }
    if (item.kind === 'math-place-rev') {
      setPicks([value]);
      tried.current = { one: String(value) };
      judgeAndReport(item, value === item.value, item.unit);
      return;
    }
    if (item.kind === 'math-steps') {
      const next = [...picks, value];
      setPicks(next);
      if (next.length < 2) return;
      // 诊断句说的是「第一步不对」：划梯子时先绕开他填的第一个
      tried.current = { one: String(next[0]) };
      judgeAndReport(
        item,
        next[0] === item.steps[0] && next[1] === item.steps[1],
        item.unit,
        stepsHint(next, item.steps),
      );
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
    // 只记「这一关的字」里孩子真正表态过的：没碰过的干扰字算答对一次，等于把别人家的字写成学过了
    const inLevel = new Set((level as CharLevel).chars);
    const touched = item.options.filter(
      (ch) => inLevel.has(ch) && (chosen.includes(ch) || item.answer.includes(ch)),
    );
    // 每个字都单独记：点错的字和漏点的字，都是这个字还没认清
    const untracked = Boolean(screen.untracked);
    if (!untracked) {
      rememberAll(
        touched.map((ch) => [unitKey('char', ch), chosen.includes(ch) === item.answer.includes(ch)] as [string, boolean]),
      );
    }
    if (verdict.ok) {
      // 分档认的是「他刚才错的那个字」：touched 里的元素是字，不是单元键
      const missed = touched.find((ch) => chosen.includes(ch) !== item.answer.includes(ch));
      showRight(unitKey('char', missed ?? item.answer[0]));
    } else {
      const missing = item.answer.filter((ch) => !chosen.includes(ch)).length;
      const extra = chosen.filter((ch) => !item.answer.includes(ch)).length;
      strike(item, familyHint(missing, extra));
    }
  }

  /** 同音字：这个音能写成哪些字，选齐才算对 */
  function submitSound() {
    if (phase !== 'idle' || screen?.kind !== 'item' || screen.item.kind !== 'char-sound') return;
    const item = screen.item;
    const verdict = judgeSet(chosen, item.answer);
    if (!screen.untracked) remember(item.unit, verdict.ok);
    if (verdict.ok) showRight(item.unit);
    else {
      const missing = item.answer.filter((ch) => !chosen.includes(ch)).length;
      const extra = chosen.filter((ch) => !item.answer.includes(ch)).length;
      strike(item, soundsHint(missing, extra));
    }
  }

  // 豆子退让：内容最低点压到它身上时，把它缩到刚好让开。
  // 场地是 overflow:hidden，不能靠滚动解决，只能让装饰退。
  // 量的是 offsetTop/offsetHeight，不是 getBoundingClientRect ——
  // 卡片正在播抖动/掉落动画时，rect 带着位移，量出来会把豆子缩得不够。
  // 豆子的尺寸从草地那块地和屏幕高度算（CSS 里 --bean），这里不再按内容量：
  // 内容压不下来时该收的是题面，不是拿角色去换篇幅。

  /**
   * 题面的最后一档：尺子（--cell）算出来的尺寸先摆一遍，量出来还高就整体缩一档。
   *
   * 为什么不靠改字号：二十种题面的换行点各不相同，逐块调字号是把同一件事做二十遍；
   * 缩放只占一个数，且最低 0.85——再小就不是这一屏的题意了。
   */
  useEffect(() => {
    const stage = stageRef.current;
    const fit = fitRef.current;
    if (!stage || !fit) return;
    const measure = () => {
      const cs = getComputedStyle(stage);
      const inner = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (inner <= 0) return;
      // 量的得是「还没缩过的那一版」：子元素的 rect 已经带着上一次的缩放，先除回去
      const cur = parseFloat(cs.getPropertyValue('--fit')) || 1;
      const boxes = Array.from(fit.children).map((el) => el.getBoundingClientRect());
      if (!boxes.length) return;
      const top = Math.min(...boxes.map((r) => r.top));
      const bottom = Math.max(...boxes.map((r) => r.bottom));
      const need = (bottom - top) / cur;
      const s = need > 0 ? Math.min(1, inner / need) : 1;
      // 地板在横屏那一档降低：矮屏上「小一点但拿得到」胜过「原大但被裁掉」
      const floor = parseFloat(cs.getPropertyValue('--fit-floor')) || 0.85;
      const next = String(Math.max(floor, Math.floor(s * 100) / 100));
      if (next !== String(cur)) stage.style.setProperty('--fit', next);
    };
    measure();
    const id = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(id);
  });

  // 这一趟留下一条痕迹：看了几张卡、做了几道题、错在哪一类。收尾屏与中途离开都记
  useEffect(() => {
    if (logged.current || (!done && !leaving)) return;
    logged.current = true;
    const top = [...hintTally.current.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    appendSession({
      levelId: level.id,
      title: level.title,
      bank: level.bank,
      planned,
      judged: judgedIds.current.size,
      taught,
      retried: retryCount.current,
      pickRight: pickRight.current,
      pickWrong: pickWrong.current,
      wrong: wrongCount.current,
      topHint: top,
      done,
    });
  }, [at, done, leaving, level, planned, taught]);

  // 第三拍：他当老师。演完才进收尾——收尾屏上的「教会了小土豆这几块」是它留下的痕迹
  if (teaching) {
    return (
      <TeachBack
        rounds={teaching}
        book={isChar ? sessionWords : undefined}
        muted={muted}
        slots={slots}
        shown={flowers}
        grows={grows}
        onBloom={bloom}
        onJudge={(ok) => {
          if (ok) pickRight.current += 1;
          else pickWrong.current += 1;
        }}
        onDone={() => {
          setTeaching(null);
          setDone(true);
        }}
      />
    );
  }

  // 走完与中途离开看到的是同一片草：花是这一趟真开过的，「回草地」是这趟唯一的出口
  if (done || leaving) {
    // 今天读下来的词与明天要再见的那几块常常是同一批：同一张单子不摆两遍
    const todayWords = pageNow.current.map((unit) => unit.text);
    const laterWords = soonUnits.map((unit) => unit.text);
    const onlyLater = laterWords.filter((text) => !todayWords.includes(text));
    return (
      <div className="play lesson2 is-finish">
        <div className="play__sky">
          <div className="play__hill play__hill--a" />
          <div className="play__hill play__hill--b" />
        </div>
        <div className="finish">
          <Bean size={112} mood={leaving ? 'calm' : 'proud'} />
          <h2 className="finish__title">
            {/*
              识字关做题时没有花，收尾就不能说「草地在长花」——屏幕上不能有一句不成立的话。
              中途离开与走完也不该是同一句话：一个是「今天就到这」，一个是「你做完了」。
            */}
            {leaving
              ? '这次先到这里'
              : isChar
                ? sessionWords.length
                  ? `今天你教会了它 ${sessionWords.length} 个词`
                  : '明天还在这儿等你'
                : flowers > 0
                  ? '今天的草地在长花'
                  : '明天还在这儿等你'}
          </h2>
          {isChar && sessionWords.length > 0 && <LearnedStrip words={sessionWords} wide />}
          {flowers > 0 && <FlowerBand slots={slots} shown={flowers} grows={grows} />}
          {/* 识字关已经把那几个词摊在本子上了，再念一遍是重复 */}
          {/* 「拼」是拼音的动作。英语收尾读的是几句现成的话，说「拼出来的」就不成立 */}
          {!leaving && !isChar && todayWords.length > 0 && (
            <p className="finish__next">
              今天你拼出来的词：<b>{todayWords.join(' · ')}</b>
              {/* 明天要见的与今天重合时只留半句：同一串词在一张纸上不摆两遍 */}
              {onlyLater.length === 0 ? ' ——明天还见' : null}
            </p>
          )}
          {(isEn || todayWords.length === 0 || onlyLater.length > 0) && (
            <p className="finish__next">
              {/* 英语的到期单位是一个场合，不是一块字：说「这几块」就把它说成了别的东西 */}
              {isEn ? '明天再说一遍' : '明天还会见到这几块'}：
              <b>{(onlyLater.length > 0 ? onlyLater : laterWords).join('、') || '新的内容'}</b>
            </p>
          )}
          {/* 上面几句是孩子的；这一行是给家长的——他不在旁边，也看得见今天卡在哪 */}
          <p className="finish__parent">
            <span>给家长</span>
            {parentLine({
              planned,
              judged: judgedIds.current.size,
              taught,
              wrong: wrongCount.current,
              topHint: [...hintTally.current.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
              due: soonUnits.length,
              done,
            })}
          </p>
          <button type="button" className="finish__go" onClick={onExit}>
            回草地
          </button>
          {done && (
            <button type="button" className="finish__again" onClick={onNext}>
              再玩一趟
            </button>
          )}
        </div>
      </div>
    );
  }

  // 计划空了（内容改过、旧存档里留着已不存在的单元）：不留一张白纸，给一条回草地的路
  if (!screen) {
    return (
      <div className="play lesson2">
        <div className="play__sky">
          <div className="play__hill play__hill--a" />
          <div className="play__hill play__hill--b" />
        </div>
        <div className="play__body">
          <button type="button" className="btn btn--go" onClick={onExit}>
            回草地
          </button>
        </div>
      </div>
    );
  }

  const hint = instructionOf(screen);
  /** 场上那一句：它是这一屏的题面，必须带字站在纸上，不能只活在顶栏 */
  const hearAsk =
    screen.kind === 'item' && screen.item.kind === 'en-ear'
      ? screen.item.speak
      : screen.kind === 'item' && screen.item.kind === 'en-turn'
        ? screen.item.ask
        : '';
  /** 「说」那一屏：一轮对话摆两次，谁点谁重放 */
  const sayItem = screen.kind === 'item' && screen.item.kind === 'en-say' ? screen.item : null;
  /** 题面的中文：只上屏，不出声——这两屏的耳朵只留给英文 */
  const hearAskZh =
    screen.kind === 'item' && screen.item.kind === 'en-ear'
      ? screen.item.speakZh
      : screen.kind === 'item' && screen.item.kind === 'en-turn'
        ? screen.item.askZh
        : '';
  /** 第一击的板子：锁住、但不判对错——答案是第二击（重演）的事 */
  const verdict: Verdict = phase === 'oops' ? 'locked' : phase;
  const revealed = phase === 'right' || phase === 'wrong' || phase === 'replay';

  /**
   * 落手那一刻的回应：不等判定，也不用知道是哪个题型。
   *
   * 用 pointerdown 而不是 click——「落手」的语义是碰到的那一瞬，迟 80ms 因果就断了。
   */
  function onFieldDown(event: React.PointerEvent<HTMLDivElement>) {
    const button = (event.target as Element | null)?.closest?.('button');
    // 这三个各有自己的一下：退出、再听一遍、念回去。「点哪儿都算」不覆盖它们
    if (button && (button.classList.contains('play__exit') || button.classList.contains('ear') || button.classList.contains('saybeat'))) return;
    // 答对之后要等他点，而且点哪儿都算：6–8 岁的孩子不一定会去瞄准那个箭头
    if (phase === 'right' && nextReady) {
      advance();
      return;
    }
    if (!button) return;
    // 已经落过手了：数字板这类没接 disabled 的卡，答完再点不能干响
    if (phase !== 'idle') return;
    sfx.tap();
  }

  return (
    <div
      className={['play', 'lesson2', (phase === 'wrong' || phase === 'oops') ? 'is-oops' : '', warm ? 'is-warm' : '', beat ? 'is-beat' : '', hit > 0 ? 'is-hit' : '', write ? 'is-write' : '']
        .filter(Boolean)
        .join(' ')}
      onPointerDown={onFieldDown}
    >
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
      </div>

      <div className="play__top">
        <button type="button" className="play__exit" onClick={() => setLeaving(true)} aria-label="回草地">
          <svg width={26} height={26} viewBox="0 0 24 24" aria-hidden>
            <path
              d="M14 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M3 20h17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" opacity="0.4" />
          </svg>
        </button>
        <span className="lesson2__name">{level.title}</span>
        <span className="play__grow" />
        {canTeach && ruleCards.length > 0 && !rulesShown && (
          <button type="button" className="play__rules" onClick={showRules}>
            再看一遍规则
          </button>
        )}
      </div>

      {fly && (
        <span
          className="flyword"
          style={
            {
              left: fly.x,
              top: fly.y,
              '--dx': `${fly.dx}px`,
              '--dy': `${fly.dy}px`,
            } as React.CSSProperties
          }
        >
          {fly.word}
        </span>
      )}

      <div className="play__body">
        <div className="play__paper">
          <div className="line">
            {screen.kind === 'teach' ? (
              <Ear
                onTap={() => playSequence([instructionOf(screen), ...teachLine(screen.card, isMath)], { muted })}
              />
            ) : (
              screen.kind === 'item' &&
              REPLAYABLE.has(screen.item.kind) && <Ear onTap={() => speakQuestion(screen.item)} />
            )}
            <span className="line__text">{sayBeat ? SAY_HINT : write ? WRITE_HINT : hint}</span>
          </div>

          {/* 题面区：纸里唯一能缩的一格。揭晓要地方就从这里让，纸与草地都不动 */}
          <div className="play__stage" ref={stageRef}>
            <div className="play__fit" ref={fitRef}>
            {write ? (
              <WriteBoard
                char={write}
                strokes={(strokesOf(write) ?? letterStrokesOf(write) ?? []) as never}
                grid={strokesOf(write) ? 'box' : 'lines'}
                onDone={() => {
                  setWrite(null);
                  setNextReady(true);
                }}
              />
            ) : (
              <>
        {screen.kind === 'teach' && (
          <>
            <TeachBoard
              card={screen.card}
              onHearWord={(word) => say(word.speak)}
              onHearExample={() => screen.card.example && say(screen.card.example)}
              onHearWay={(way) => say(way.say)}
              onHearPart={
                isMath
                  ? undefined
                  : (part) => {
                      const speak = speakOfPiece(part);
                      if (speak) say(speak);
                    }
              }
            />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'pick' && (
          <>
            {screen.item.stem && <p className="pick-stem">{screen.item.stem}</p>}
            <PickBoard item={screen.item} picked={picked} locked={phase === 'oops'} narrowed={narrow.one} onPick={pickOption} />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'blend' && (
          <>
            <BlendBoard
              item={screen.item}
              sm={blend.sm}
              ym={blend.ym}
              verdict={verdict}
              narrowedSm={narrow.sm}
              narrowedYm={narrow.ym}
              onPick={pickBlend}
            />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'tone' && (
          <>
            <ToneBoard item={screen.item} at={tone.at} tone={tone.tone} verdict={verdict} onPick={pickTone} narrowed={narrow.tone} />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'tone-word' && (
          <>
            <ToneWordBoard
              item={screen.item}
              value={toneWord}
              verdict={verdict}
              narrowed={narrow.tone}
              onPick={pickToneWord}
            />
          </>
        )}

        {screen.kind === 'item' && (screen.item.kind === 'en-ear' || screen.item.kind === 'en-turn') && (
          <EnHearBoard
            item={screen.item}
            ask={hearAsk}
            askZh={hearAskZh}
            picked={picked}
            locked={phase === 'oops'}
            narrowed={narrow.one}
            onPick={pickOption}
            onHear={(text) => say(text)}
            onHearAsk={() => say(hearAsk)}
          />
        )}

        {sayItem && (
          <EnSay
            text={sayItem.speak}
            zh={sayItem.zh}
            ask={sayItem.ask}
            askZh={sayItem.askZh}
            onAsk={() =>
              playSequence(
                [sayItem.ask, sayItem.askZh].filter((line): line is string => Boolean(line)),
                { muted },
              )
            }
            onModel={() => playSequence([sayItem.speak, sayItem.zh], { muted })}
          />
        )}

        {screen.kind === 'item' && screen.item.kind === 'char-flash' && (
          // 候选要等字撑掉之后才出现：先看着找，就白记了。
          // 这一题型不挂听筒：题面是形，没有可重听的东西
          flash === 'hide' ? (
            <CharField
              options={screen.item.options}
              picked={picked}
              answer={screen.item.answer}
              locked={phase === 'oops'}
              narrowed={narrow.one}
              onPick={pickOption}
            />
          ) : (
            <div className="flashstage">
              <span className={flash === 'show' ? 'flashchar is-on' : 'flashchar'}>
                {flash === 'show' ? screen.item.ch : ''}
              </span>
            </div>
          )
        )}

        {screen.kind === 'item' &&
          (screen.item.kind === 'char-find' || screen.item.kind === 'char-near' || screen.item.kind === 'char-compose') && (
          <>
            {screen.item.kind === 'char-compose' && <ComposePrompt parts={screen.item.parts} />}
            <CharField
              options={screen.item.options}
              picked={picked}
              answer={screen.item.answer}
              locked={phase === 'oops'}
              narrowed={narrow.one}
              onPick={pickOption}
            />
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
              <NumberPad
                options={screen.item.options}
                used={picks}
                narrowed={narrow.one}
                onPick={pickNumber}
                disabled={phase !== 'idle'}
              />
            )}
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'math-pair' && (
          <>
            <PairBoard item={screen.item} filled={picks} verdict={verdict} />
            <NumberPad
              options={screen.item.options}
              used={picks}
              narrowed={narrow.one}
              onPick={pickNumber}
              disabled={phase !== 'idle'}
            />
          </>
        )}

        {screen.kind === 'item' && (screen.item.kind === 'math-fill' || screen.item.kind === 'math-steps') && (
          <>
            {screen.item.kind === 'math-steps' ? (
              <StepsBoard item={screen.item} filled={picks} verdict={verdict} />
            ) : (
              <FillBoard item={screen.item} filled={picks} verdict={verdict} />
            )}
            {/* 两个空可能填同一个数（7+6 就是 3、3）：板上摆两张，每张只用一次 */}
            <NumberPad
              options={screen.item.options}
              used={screen.item.kind === 'math-steps' ? [] : picks}
              usedIdx={screen.item.kind === 'math-steps' ? spentOf(screen.item.options, picks) : undefined}
              narrowed={narrow.one}
              onPick={pickNumber}
              disabled={phase !== 'idle'}
            />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'math-place' && (
          <>
            <PlaceBoard slots={placeSlots} value={screen.item.value} verdict={verdict} />
            <NumberPad
              options={screen.item.options}
              used={placeSlots.filter((x): x is number => x !== null)}
              usedIdx={spentOf(screen.item.options, placeSlots)}
              narrowed={narrow.one}
              onPick={pickNumber}
              disabled={phase !== 'idle'}
            />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'math-place-rev' && (
          <>
            <PlaceRevBoard tens={screen.item.tens} ones={screen.item.ones} verdict={verdict} />
            <NumberPad
              options={screen.item.options}
              used={picks}
              usedIdx={spentOf(screen.item.options, picks)}
              narrowed={narrow.one}
              onPick={pickNumber}
              disabled={phase !== 'idle'}
            />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'char-build' && (
          <>
            <BuildBoard
              item={screen.item}
              built={built}
              verdict={verdict}
              onFill={fillNext}
              onPlace={putSlot}
              onRemove={removeSlot}
              drop={phase === 'oops'}
              narrowed={narrow.one}
            />
          </>
        )}

        {screen.kind === 'item' && screen.item.kind === 'char-sound' && (
          <FamilyBoard
            radical={screen.item.sound}
            caption="也读这个音"
            options={screen.item.options}
            chosen={chosen}
            onToggle={toggleFamily}
            onSubmit={submitSound}
            done={revealed}
            answer={screen.item.answer}
            narrowed={narrow.one}
          />
        )}

        {screen.kind === 'item' && screen.item.kind === 'char-family' && (
          <FamilyBoard
            radical={screen.item.radical}
            options={screen.item.options}
            chosen={chosen}
            onToggle={toggleFamily}
            onSubmit={submitFamily}
            done={revealed}
            answer={screen.item.answer}
          />
        )}

                {/* 答对之后的第二拍：这一下交给他念。点它，小土豆把这一句念回去 */}
                {sayBeat && (
                  <button
                    type="button"
                    className={heard ? 'saybeat is-heard' : 'saybeat'}
                    onClick={sayIt}
                    aria-label={SAY_HINT}
                  >
                    {sayBeat.lines.map((line, i) => (
                      <b
                        key={`${i}-${line}`}
                        className={sayBeat.lines.length > 1 ? 'saybeat__line is-small' : 'saybeat__line'}
                      >
                        {line}
                      </b>
                    ))}
                    {sayBeat.speak && <SpeakerGlyph size={22} />}
                  </button>
                )}
              </>
            )}
            </div>
          </div>

          {/* 纸脚右下角：「下一步」只在这一个地方出现，一屏最多一个 */}
          {exitShown({ screen, phase, writing: write !== null, nextReady, replayDone, heardAll }) && (
              <div className="play__action">
                <button type="button" className="replay-go" onClick={advance} aria-label="往下">
                  <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden>
                    <path
                      d="M9 5l7 7-7 7"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            )}
        </div>
      </div>

      {/* 草地：花与豆子长在这条道上，不长在纸上——它按自己的高度立足，谁也别把它顶出去 */}
      <div className="play__ground">
        {isChar && <LearnedStrip words={sessionWords} fresh={sessionWords.length} />}

        {/* 花对所有科都长：它是「我这一下让场地变了」的即时痕迹，和那张词表不是一回事 */}
        <FlowerBand slots={slots} shown={flowers} grows={grows} />

        {/* 它站在草地上，不在顶栏里：96px 挂在一行工具栏里，怎么动都只是个图标 */}
        <div
          className={beanFx ? `play__bean is-${beanFx.kind}` : 'play__bean'}
          key={`${reactNo}-${beanFx?.kind ?? ''}-${beanFx?.n ?? 0}`}
          style={
            beanFx?.kind === 'gulp' && meet
              ? ({ '--bx': `${meet.x}px`, '--by': `${meet.y}px` } as React.CSSProperties)
              : undefined
          }
          data-react={reaction ?? (phase === 'wrong' || phase === 'oops' ? 'oops' : undefined)}
          data-yay={phase === 'right' ? '' : undefined}
        >
          <Bean
            size={168}
            idle
            mood={
              beanFx?.kind === 'cheer'
                ? 'grin'
                : phase === 'right'
                  ? 'happy'
                  : phase === 'wrong'
                    ? 'droop'
                    : phase === 'oops'
                      ? 'gasp'
                      : 'focus'
            }
            pose={pose ?? (beat ? 'turn' : think ? 'think' : undefined)}
          />
          {praise && !beanFx ? (
            <span className="praise" role="status">
              {praise}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

