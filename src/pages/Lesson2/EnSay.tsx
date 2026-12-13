/**
 * 说：听小豆说一遍，跟着说。
 *
 * 这一科不验发音：不申请麦克风、不录音、不回放、不留档。
 * 屏上只有那一轮对话和两个可以再听一遍的地方——听众是他自己的耳朵和旁边的大人。
 * 没有程序在听，屏上就不许装作在听（没有波形、没有「我在听」）。
 */
import { Bean } from '@/components/Bean';
import { SpeakerGlyph } from '@/components/Glyph';

type Props = {
  /** 他要跟的那一句：屏上摆成字，声音同时放 */
  text: string;
  /** 小豆先问的那一句：摆小一档，说的是这一轮的先后 */
  ask?: string;
  askZh?: string;
  /** 他要跟的那一句的意思是 */
  zh: string;
  /** 重放小豆问的那一句 */
  onAsk: () => void;
  /** 重放他要跟的那一句 */
  onModel: () => void;
};

export function EnSay({ text, ask, askZh, zh, onAsk, onModel }: Props) {
  return (
    <div className="ensay">
      {/* 一轮对话摆成两件事：小豆问的那句（小一档，点它就重问），
          和你要跟着说的那句（大一档，点它就把示范音再放一遍）。
          这一轮必须在这里出现——「听懂」要考的正是这一轮的先后，没出现过就只能猜 */}
      {ask && (
        <button type="button" className="ensay__ask" onClick={onAsk} aria-label="再听一遍他问的">
          <Bean size={40} idle mood="focus" />
          <span className="ensay__askblock">
            <span className="ensay__asktext">{ask}</span>
            <span className="ensay__askzh">{askZh}</span>
          </span>
          <SpeakerGlyph size={18} />
        </button>
      )}

      <button type="button" className="ensay__line" onClick={onModel} aria-label="再听一遍这一句">
        <span className="ensay__lineblock">
          <span className="ensay__linetext">{text}</span>
          <span className="ensay__zh">{zh}</span>
        </span>
        <SpeakerGlyph size={22} />
      </button>
    </div>
  );
}
