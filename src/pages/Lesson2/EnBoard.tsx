/**
 * 英语科的题面：场上摆的是一张张图，不是一个字的字形。
 *
 * 判定照旧只认"孩子交出的那一张"，不认"还剩几个选项"——
 * 所以这里只负责把图摆好、把选中态标出来，对错由 judgePick 说了算。
 *
 * 锁住时（第一击之后）只标他自己点错的那张，绝不标正确答案：
 * 答案是第二击的事，提前标出来，"不揭晓"就是空话。
 */
import type { EnPhrase } from '@/learn/enLesson';
import { Pic } from '@/components/Pics';

export type EnBoardItem = {
  kind: 'en-pick' | 'en-find' | 'en-letter';
  options: EnPhrase[];
  answer: string;
};

type Props = {
  item: EnBoardItem;
  picked: string | null;
  onPick: (text: string) => void;
  locked?: boolean;
  narrowed?: string[];
};

export function EnBoard({ item, picked, onPick, locked, narrowed }: Props) {
  const layout = item.kind === 'en-find' ? 'field' : 'rail';
  return (
    <div className={`enboard enboard--${layout}`}>
      {item.options.map((option) => {
        const out = narrowed?.includes(option.text) ?? false;
        const cls = [
          'enboard__card',
          out ? 'is-out' : '',
          picked === option.text ? (option.text === item.answer ? 'is-right' : 'is-wrong') : '',
          !locked && picked && option.text === item.answer && option.text !== picked ? 'is-right' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={option.text}
            type="button"
            className={cls}
            onClick={() => onPick(option.text)}
            disabled={locked || picked !== null || out}
            aria-label={option.text}
          >
            <Pic phrase={option} />
          </button>
        );
      })}
    </div>
  );
}
