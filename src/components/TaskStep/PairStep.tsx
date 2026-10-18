import { useState } from 'react';
import { Icon } from '@/components/Icon/Icon';
import type { PairStep } from '@/types';

type Props = {
  step: PairStep;
  pairs: Record<string, string>;
  scaffold: boolean;
  solved: boolean;
  onPair: (leftId: string, rightId: string) => void;
};

export function PairStep({ step, pairs, scaffold, solved, onPair }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const matchedRight = new Set(Object.values(pairs));
  const firstUnmatched = step.pairs.find((pair) => !pairs[pair.leftId]);
  const hintLeft = scaffold && !solved ? firstUnmatched?.leftId : undefined;
  const hintRight = scaffold && !solved ? firstUnmatched?.rightId : undefined;

  function pickLeft(leftId: string) {
    if (pairs[leftId] || solved) return;
    setSelected((current) => (current === leftId ? null : leftId));
  }

  function pickRight(rightId: string) {
    if (solved || matchedRight.has(rightId)) return;
    if (!selected) return;
    const leftId = selected;
    setSelected(null);
    onPair(leftId, rightId);
  }

  return (
    <div className="pair">
      <div className="pair-column">
        {step.left.map((item) => {
          const matched = Boolean(pairs[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              className={[
                'pair-item',
                matched ? 'pair-item--matched' : '',
                selected === item.id ? 'pair-item--selected' : '',
                hintLeft === item.id ? 'pair-item--hint' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={matched || solved}
              onClick={() => pickLeft(item.id)}
            >
              {item.icon && <Icon name={item.icon} size={40} />}
              <span className="pair-item__label">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="pair-column">
        {step.right.map((item) => {
          const matched = matchedRight.has(item.id);
          return (
            <button
              key={item.id}
              type="button"
              className={[
                'pair-item',
                matched ? 'pair-item--matched' : '',
                hintRight === item.id ? 'pair-item--hint' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={matched || solved}
              onClick={() => pickRight(item.id)}
            >
              {item.icon && <Icon name={item.icon} size={40} />}
              <span className="pair-item__label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
