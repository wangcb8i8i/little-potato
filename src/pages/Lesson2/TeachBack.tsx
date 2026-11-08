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
 * 小土豆读错了，他按「不对」，把那张牌递给它，它再读一遍。
 *
 * 判错不记错、不落红：这一拍是读，不是考。听香了只是「再听听」，
 * 再听一遍还这样就直接揭晓——最后一定收敛到正确读法，不存在过不去的人。
 */

type Props = {
  rounds: TeachRound[];
  muted: boolean;
  /** 草地：教成一回也在同一片场地上长花，不是弹一个小图标 */
  slots: FlowerSlot[];
  shown: number;
  grows: Grow[];
  /** 教会一次开一朵花：这片草地按「他做过的事」长，不按题量长 */
  onBloom: () => void;
  onDone: () => void;
  /** 识字关不给花：这一趟的成绩是本子，不是草地 */
  book?: string[];
};

type Phase = 'ask' | 'mimic' | 'judge' | 'fix' | 'won';

/** 小土豆说完了多久之后才问他「对不对」：两个声音叠在一起就成了一句话 */
const ASK_GAP = 250;
/** 「小土豆学会了」之后停留多久 */
const WIN_MS = 1500;

export function TeachBack({ rounds, muted, slots, shown, grows, onBloom, onDone, book }: Props) {
  const [at, setAt] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [pose, setPose] = useState<'squint' | 'turn' | null>(null);
  /** 这一轮已经重听过一遍：第二次还是听岔就直接揭晓 */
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

  /** 他说完了，让小土豆跟着说一遍 */
  const poke = useCallback(() => {
    if (phase !== 'ask' || !round) return;
    setPhase('mimic');
    playOrSpeak(round.mimic, { muted });
    void whenQuiet().then(() =>
      later(() => {
        setPhase('judge');
        playOrSpeak('小土豆读得对不对', { muted });
      }, ASK_GAP),
    );
  }, [later, muted, phase, round]);

  const win = useCallback(() => {
    setPhase('won');
    setPose('squint');
    playOrSpeak('小土豆会读了', { muted });
    onBloom();
    later(next, WIN_MS);
  }, [later, muted, next, onBloom]);

  const fix = useCallback(() => {
    setPhase('fix');
    setPose('turn');
    playOrSpeak('把它递给小土豆', { muted });
  }, [muted]);

  /** 把牌递过去：牌本来就在屏幕上，这一下不是再选一次，是「交给它」 */
  const handOff = useCallback(() => {
    if (phase !== 'fix') return;
    win();
  }, [phase, win]);

  /** 他替小土豆判的那一下 */
  const judge = useCallback(
    (saidRight: boolean) => {
      if (phase !== 'judge' || !round) return;
      const mimicRight = !round.mimicWrong;
      if (saidRight === mimicRight) {
        if (mimicRight) win();
        else fix();
        return;
      }
      // 听岔了：再听一遍。不放行、不落红——这一拍是教，不是考
      if (!again) {
        setAgain(true);
        setPhase('mimic');
        playOrSpeak(round.mimic, { muted });
        void whenQuiet().then(() => later(() => setPhase('judge'), ASK_GAP));
        return;
      }
      // 他不肯改口就不再争：把牌递给小土豆，让它把正确的那一下再念一遍
      fix();
    },
    [again, fix, later, muted, phase, round, win],
  );

  if (!round) return null;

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

        <button
          type="button"
          className={phase === 'fix' ? 'teacher__card is-hand' : 'teacher__card'}
          onClick={handOff}
          disabled={phase !== 'fix'}
        >
          <span className="teacher__word">
            {round.unit.pic && (
              <span className="teacher__pic">
                <Pic phrase={round.unit.pic} />
              </span>
            )}
            <span>{round.unit.text}</span>
            {round.unit.py && <span className="teacher__py">{round.unit.py}</span>}
          </span>
        </button>

        <button
          type="button"
          className={phase === 'ask' ? 'teacher__bean is-waiting' : 'teacher__bean'}
          onClick={poke}
          disabled={phase !== 'ask'}
          aria-label="点小土豆，让他跟着你读"
        >
          <Bean size={172} mood={phase === 'won' ? 'grin' : 'focus'} pose={pose ?? undefined} />
        </button>

        {phase === 'judge' && (
          <div className="teacher__judge">
            <button type="button" className="teacher__btn is-yes" onClick={() => judge(true)} aria-label="小土豆读得对">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path
                  d="M5 13l4.5 4.5L19 7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button type="button" className="teacher__btn is-no" onClick={() => judge(false)} aria-label="小土豆读得不对">
              <svg viewBox="0 0 24 24" aria-hidden>
                <path
                  d="M7 7l10 10M17 7L7 17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        )}

        {book ? <LearnedStrip words={book} wide /> : <FlowerBand slots={slots} shown={shown} grows={grows} />}
      </div>
    </div>
  );
}
