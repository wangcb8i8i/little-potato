/**
 * 听清 / 听懂：纸的上半是「要跟它一样的那一句」，下半是三条回声。
 *
 * 题面必须站在场上——比较这件事要发生在纸上，不能发生在记忆里。
 * 5–7 岁的短时记忆撑不住三条只差一个音的声音：目标句一旦只活在顶栏，
 * 他就得先把三条背下来，再回头跟一个已经消失的东西比。
 *
 * 三条回声只有声音、没有字：选项上一出字，这道题就变成读题，耳朵可以放假。
 *
 * 两击的语义靠形说：第一下响并留下痕迹（底色转暖、喇叭转实、角上一点），
 * 第二下整块抬起来——抬起来才是「就是它」，边色加深是不够给不认字的孩子看的。
 */
import { useEffect, useState } from 'react';
import { Bean } from '@/components/Bean';
import { SpeakerGlyph } from '@/components/Glyph';

export type EnHearItem = {
  kind: 'en-ear' | 'en-turn';
  options: string[];
  answer: string;
};

type Props = {
  item: EnHearItem;
  /** 场上那一句：听清是题面本身，听懂是小豆刚说过的 */
  ask: string;
  askZh: string;
  picked: string | null;
  onPick: (text: string) => void;
  onHear: (text: string) => void;
  onHearAsk: () => void;
  locked?: boolean;
  narrowed?: string[];
};

export function EnHearBoard({ item, ask, askZh, picked, onPick, onHear, onHearAsk, locked, narrowed }: Props) {
  /** 听过的那几条：这一块屏上唯一的「我记得我点过它」 */
  const [heard, setHeard] = useState<string[]>([]);
  /** 按住哪一条听过了：这一条再按一下就定它 */
  const [armed, setArmed] = useState<string | null>(null);
  useEffect(() => {
    setHeard([]);
    setArmed(null);
  }, [item.kind, item.options.join('|')]);

  return (
    <div className="enhear">
      <button type="button" className="enhear__ask" onClick={onHearAsk} aria-label="再听一遍这一句">
        <Bean size={56} idle mood="focus" />
        <span className="enhear__askblock">
          <span className="enhear__say">{ask}</span>
          <span className="enhear__zh">{askZh}</span>
        </span>
        <SpeakerGlyph size={22} />
      </button>

      <div className="enhear__rail">
        {item.options.map((text) => {
          const out = narrowed?.includes(text) ?? false;
          const chosen = picked === text;
          const cls = [
            'enhear__card',
            heard.includes(text) ? 'is-heard' : '',
            armed === text ? 'is-armed' : '',
            chosen ? (text === item.answer ? 'is-right' : 'is-wrong') : '',
            locked && picked && text === item.answer && !chosen ? 'is-right' : '',
            out ? 'is-out' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={text}
              type="button"
              className={cls}
              disabled={locked || picked !== null || out}
              aria-label="听这一条"
              onClick={() => {
                onHear(text);
                setHeard((list) => (list.includes(text) ? list : [...list, text]));
                if (armed === text) onPick(text);
                else setArmed(text);
              }}
            >
              <span className="enhear__dot" aria-hidden />
              <SpeakerGlyph size={44} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
