import { useCallback, useEffect, useRef, useState } from 'react';
import { playOrSpeak, whenQuiet } from '@/speech/clips';
import { Bean } from '@/components/Bean';
import { FlowerBand, type FlowerSlot, type Grow } from '@/components/Flowers';
import { LearnedStrip } from '@/components/LearnedStrip';
import type { TeachRound } from '@/learn/teachBack';
import { Pic } from '@/components/Pics';

/**
 * 读一页。
 *
 * 牌一直摆在屏幕上：他先大声读一遍，点小土豆之后它才跟着读。
 *
 * 没有语音识别，就不能假装能判发音。所以这一拍只讨一件可证伪的事：
 * 小土豆**读错的那一轮**，它念的是另一张牌——他指对了，说明他真在听差别。
 * 读对的那一轮本来就只是确认，直接过去，不开花。
 * 开花只开在「我听出了它的错」上：按一下按钮就能拿满分的那一版，花对不上任何事。
 */

type Props = {
  rounds: TeachRound[];
  muted: boolean;
  /** 草地：听出一次差别也在同一片场地上长花，不是弹一个小图标 */
  slots: FlowerSlot[];
  shown: number;
  grows: Grow[];
  /** 指认对了才开花：这片草地按「他真听出来的」长，不按点了几次长 */
  onBloom: () => void;
  /** 指认的结果交给上面记账：这是产品里唯一一条「他听没在听」的信号 */
  onJudge?: (ok: boolean) => void;
  onDone: () => void;
  /** 识字关不给花：这一趟的成绩是本子，不是草地 */
  book?: string[];
};

type Phase = 'ask' | 'mimic' | 'pick' | 'fix' | 'won';

/** 小土豆说完了多久之后才问他：两个声音叠在一起就成了一句话 */
const ASK_GAP = 250;
/** 「小土豆学会了」之后停留多久 */
const WIN_MS = 1500;

export function TeachBack({ rounds, muted, slots, shown, grows, onBloom, onJudge, onDone, book }: Props) {
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [pose, setPose] = useState<'squint' | 'turn' | null>(null);
  /** 这一轮已经重听过一遍：第二次还指错就直接把牌递过去，不再兜圈子 */
  const [again, setAgain] = useState(false);
  const timers = useRef<number[]>([]);
  const round = rounds[at];

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  useEffect(
    () => () => {
      for (const id of timers.current) window.clearTimeout(id);
    },
    [],
  );

  const next = useCallback(() => {
    timers.current = [];
    if (at + 1 >= rounds.length) onDone();
    else setAt(at + 1);
  }, [at, onDone, rounds.length]);

  useEffect(() => {
    if (!round) return;
    setPhase('ask');
    setPose(null);
    setAgain(false);
    playOrSpeak('大声读出来', { muted });
    later(() => playOrSpeak('点小土豆，他就跟着你读', { muted }), 2800);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);

  const win = useCallback(
    (bloom: boolean) => {
      setPhase('won');
      setPose('squint');
      playOrSpeak('小土豆会读了', { muted });
      if (bloom) onBloom();
      later(next, WIN_MS);
    },
    [later, muted, next, onBloom],
  );

  /** 他说完了，让小土豆跟着说一遍；读错的那一轮要他说出「刚才念的是哪一张」 */
  const poke = useCallback(() => {
    if (phase !== 'ask' || !round) return;
    setPhase('mimic');
    playOrSpeak(round.mimic, { muted });
    void whenQuiet().then(() =>
      later(() => {
        if (!round.mimicWrong) {
          // 念的就是他那张：这一轮只是确认，不开花
          win(false);
          return;
        }
        setPhase('pick');
        playOrSpeak('它念的是哪一个', { muted });
      }, ASK_GAP),
    );
  }, [later, muted, phase, round, win]);

  const fix = useCallback(() => {
    setPhase('fix');
    setPose('turn');
    playOrSpeak('把它递给小土豆', { muted });
  }, [muted]);

  /** 把牌递过去：牌本来就在屏幕上，这一下不是再选一次，是「交给它」 */
  const handOff = useCallback(() => {
    if (phase !== 'fix') return;
    win(false);
  }, [phase, win]);

  /** 他指认的那一下：对了才算听见了差别 */
  const pick = useCallback(
    (text: string) => {
      if (phase !== 'pick' || !round) return;
      if (text === round.unit.text) {
        onJudge?.(true);
        win(true);
        return;
      }
      onJudge?.(false);
      // 指错了：再听一遍。还不改口就把牌递过去，让它把正确的那一下念出来
      if (!again) {
        setAgain(true);
        setPhase('mimic');
        playOrSpeak(round.mimic, { muted });
        void whenQuiet().then(() =>
          later(() => {
            setPhase('pick');
            playOrSpeak('它念的是哪一个', { muted });
          }, ASK_GAP),
        );
        return;
      }
      fix();
    },
    [again, fix, later, muted, onJudge, phase, round, win],
  );

  if (!round) return null;

  /** 两张牌：正确那张，与小土豆刚才可能念成的那张。只出文字不出图——图会替耳朵答题 */
  const cards = round.mimicWrong ? [round.unit.text, round.mimic] : [];

  return (
    <div className={['play', 'lesson2', 'teacher', phase === 'won' ? 'is-won' : ''].filter(Boolean).join(' ')}>
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
        <div className="play__cloud play__cloud--a" />
        <div className="play__cloud play__cloud--b" />
      </div>

      <div className="play__top">
        <span className="lesson2__name">读一页</span>
      </div>

      <div className="play__body">
        <div className="stage-hint">读出来，小土豆跟着你</div>

        {/* 指认那一拍把原卡收起来：它就在屏幕上写着正确答案，摆着就变成送分 */}
        {phase !== 'pick' && (
          <button
            type="button"
            className={phase === 'fix' ? 'teacher__card is-hand' : 'teacher__card'}
            onClick={handOff}
            disabled={phase !== 'fix'}
          >
            <span className={round.unit.pic ? 'teacher__word is-en' : 'teacher__word'}>
              {round.unit.pic && (
                <span className="teacher__pic">
                  <Pic phrase={round.unit.pic} />
                </span>
              )}
              <span>{round.unit.text}</span>
              {round.unit.py && <span className="teacher__py">{round.unit.py}</span>}
            </span>
          </button>
        )}

        <button
          type="button"
          className={phase === 'ask' ? 'teacher__bean is-waiting' : 'teacher__bean'}
          onClick={poke}
          disabled={phase !== 'ask'}
          aria-label="点小土豆，让他跟着你读"
        >
          <Bean size={172} mood={phase === 'won' ? 'grin' : 'focus'} pose={pose ?? undefined} />
        </button>

        {phase === 'pick' && (
          <div className="teacher__judge">
            {cards.map((text) => (
              <button
                key={text}
                type="button"
                className={text === round.unit.text ? 'teacher__pick is-own' : 'teacher__pick'}
                onClick={() => pick(text)}
                aria-label={`它念的是「${text}」`}
              >
                {text}
              </button>
            ))}
          </div>
        )}

        {book ? <LearnedStrip words={book} wide /> : <FlowerBand slots={slots} shown={shown} grows={grows} />}
      </div>
    </div>
  );
}
