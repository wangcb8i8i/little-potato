import { useEffect, useMemo, useRef } from 'react';
import { playSequence } from '@/speech/clips';
import { cnNumber } from '@/speech/numbers';
import { Bean, FlowerBand, flowerSlots } from '@/pages/Play/formats';

type Props = {
  sessionNo: number;
  /** 今天认下来的字；只给读屏和家长看，孩子看见的是花 */
  collected: string[];
  /** 开了几朵花 = 今天答对了几道 */
  flowers: number;
  /** 这节课要判对错的题总数：花位按它排，换页时花不会挪位置 */
  total: number;
  voiceUri: string | null;
  muted: boolean;
  onHome: () => void;
};

/**
 * 结束页就是那片草地。
 * 不给分数、不给「还差几次」——孩子低头数自己种下的花，就知道今天做了多少。
 */
export function DonePage({ sessionNo, collected, flowers, total, voiceUri, muted, onHome }: Props) {
  /** 评价只说三档，不给分数、不给排名 */
  const ratio = total > 0 ? flowers / total : 1;
  const verdict = ratio >= 1 ? '今天全对啦' : ratio >= 0.8 ? '今天大部分都对了' : '有几道下次再练练';
  const cheers = ['明天还在这儿等你', '小豆陪你一起走', '今天的草地开满了花'];
  const cheer = useMemo(() => cheers[Math.floor(Math.random() * cheers.length)], []);

  const spoken = useRef(false);
  useEffect(() => {
    if (spoken.current) return;
    spoken.current = true;
    playSequence([verdict, cheer], { voiceUri, muted, rate: 0.9 });
  }, [verdict, cheer, voiceUri, muted]);

  return (
    <div className="play outro">
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
        <div className="play__cloud play__cloud--a" />
        <div className="play__cloud play__cloud--b" />
      </div>

      <div className="outro__words">
        <h1>三个地方都走完了</h1>
        <p>{verdict}</p>
        <p className="outro__cheer">{cheer}</p>
      </div>

      <div className="outro__bean">
        <Bean />
      </div>

      <FlowerBand slots={flowerSlots(Math.max(total, flowers, 1))} shown={flowers} />

      <button type="button" className="outro__home" onClick={onHome}>
        回去
      </button>

      <p className="play__sr">
        第 {cnNumber(sessionNo)} 次，答对 {flowers} 道，今天认了 {collected.join('、') || '没有新字'}
      </p>
    </div>
  );
}
