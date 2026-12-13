/**
 * 一屏的出口算不算开。
 *
 * 出口只有一个：纸脚右下角那个箭头，一屏最多一个。它是整屏唯一的「往下」，
 * 所以它不许被「他先做了什么」扣住——答对了就该能走。
 * 「该你了」「听一遍」是纸上的内容，不是钥匙；一旦让它们当钥匙，
 * 答对之后这一屏就没有路了，而屏幕上看起来一切正常。
 *
 * 这里拿不到 sayBeat / heard / picked 之类的字段，是故意的：
 * 拿不到，就没法把它写成条件。
 */
import type { Screen } from './lesson';

export type Phase = 'idle' | 'wrong' | 'oops' | 'right' | 'replay';

export type ExitState = {
  screen: Screen;
  phase: Phase;
  /** 描红占着纸：写完它自己那一拍才轮到出口 */
  writing: boolean;
  /** 答对之后花开完了，出口才亮——不与花开抢同一个瞬间 */
  nextReady: boolean;
  /** 回看态：整屏重放完 */
  replayDone: boolean;
  /** 教屏 / 跟读屏：这一屏的话播完了 */
  heardAll: boolean;
};

export function exitShown(s: ExitState): boolean {
  if (s.writing) return false;
  switch (s.phase) {
    case 'right':
      return s.nextReady;
    case 'replay':
      return s.replayDone;
    case 'idle':
    case 'wrong':
    case 'oops':
      // 教屏与跟读屏没有「答对」那一下：这一屏的话播完才放行
      return (s.screen.kind === 'teach' || isEnSay(s.screen)) && s.heardAll;
  }
}

function isEnSay(screen: Screen): boolean {
  return screen.kind === 'item' && screen.item.kind === 'en-say';
}
