import { Icon } from '@/components/Icon/Icon';
import type { OrderStep } from '@/types';

type Props = {
  step: OrderStep;
  order: string[];
  wrongIds: string[];
  scaffold: boolean;
  solved: boolean;
  onPick: (cardId: string) => void;
};

const SLOT_LABELS = ['先', '再', '最后'];

function slotLabel(index: number, total: number): string {
  if (total <= 3) return SLOT_LABELS[index] ?? String(index + 1);
  return String(index + 1);
}

export function OrderStep({
  step,
  order,
  wrongIds,
  scaffold,
  solved,
  onPick,
}: Props) {
  const expected = step.correctOrder[order.length];
  const hintId = scaffold && !solved ? expected : undefined;
  const byId = new Map(step.cards.map((card) => [card.id, card]));

  return (
    <div className="order">
      <div className="order-slots">
        {step.correctOrder.map((_, index) => {
          const cardId = order[index];
          const card = cardId ? byId.get(cardId) : undefined;
          return (
            <div
              key={index}
              className={`order-slot${card ? ' order-slot--filled' : ''}`}
            >
              <span className="order-slot__index">
                {slotLabel(index, step.correctOrder.length)}
              </span>
              {card ? (
                <button
                  type="button"
                  className="order-slot__card"
                  onClick={() => onPick(card.id)}
                  aria-label={`把${card.label}拿回来`}
                >
                  {card.icon && <Icon name={card.icon} size={30} />}
                  <span>{card.label}</span>
                </button>
              ) : (
                <span className="order-slot__empty" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      <div className="order-cards">
        {step.cards.map((card) => {
          const placed = order.includes(card.id);
          const isWrong = wrongIds.includes(card.id);
          const isHint = hintId === card.id;
          return (
            <button
              key={card.id}
              type="button"
              className={[
                'order-card',
                placed ? 'order-card--placed' : '',
                isWrong ? 'order-card--wrong' : '',
                isHint ? 'order-card--hint' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              disabled={placed || solved}
              onClick={() => onPick(card.id)}
            >
              {card.icon && <Icon name={card.icon} size={40} />}
              <span className="order-card__label">{card.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
