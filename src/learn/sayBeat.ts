/**
 * 答对之后那一拍：把他刚做出的那一下交还给他念。
 *
 * 只在他**确实做出了一个东西**的题型上摆——选形、找字、指图都算，他刚在场上把它认了出来。
 * 归族（多选）与标调（两个维度）不摆：一句话念不清它们做对了什么；位值题不摆，
 * 答案不是一个数，是两个位。
 *
 * 描红与这一拍不叠（见 LessonPage 的调用处）：有笔顺的字走描红，那一拍的分量更重。
 * 拼词也不摆：它自己的收尾（撞开 → 吞下去 → 把这个词念出来）已经占了这个位置。
 *
 * 这一拍不判对错、不记账——没有语音识别，它给的是「他真的开口了」这个动作，
 * 以及站在旁边的人能当场看出他是认出来的还是猜中的。
 */
import { displaySyllable } from './pinyin';
import type { Item } from './lesson';

export type SayBeat = { lines: string[]; speak: string | null };

/** @returns 摆什么、念什么；不摆的题型返回 undefined */
export function sayBeatOf(item: Item): SayBeat | undefined {
  switch (item.kind) {
    case 'pick':
    case 'blend':
      return { lines: [displaySyllable(item.answer)], speak: item.speak };
    case 'char-find':
    case 'char-flash':
    case 'char-near':
    case 'char-compose':
      return { lines: [item.ch], speak: item.speak };
    case 'en-pick':
    case 'en-find':
      return { lines: [item.answer], speak: item.speak };
    case 'math-fill':
    case 'math-pair':
      return { lines: [String(item.answer)], speak: null };
    case 'math-steps': {
      const [first, second] = item.steps;
      const sign = item.op === '+' ? '+' : '−';
      const mid = item.op === '+' ? item.a + first : item.a - first;
      const end = item.op === '+' ? item.a + item.b : item.a - item.b;
      // 过程那两句话音频里没有：小土豆念不了就不念，屏幕上摆出来让他自己读
      return { lines: [`${item.a} ${sign} ${first} = ${mid}`, `${mid} ${sign} ${second} = ${end}`], speak: null };
    }
    default:
      return undefined;
  }
}
