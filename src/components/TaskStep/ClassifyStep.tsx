import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Icon } from '@/components/Icon/Icon';
import type { ClassifyStep } from '@/types';

type Props = {
  step: ClassifyStep;
  placements: Record<string, string>;
  wrongIds: string[];
  scaffold: boolean;
  solved: boolean;
  onPlace: (cardId: string, binId: string) => void;
};

export function ClassifyStep({
  step,
  placements,
  wrongIds,
  scaffold,
  solved,
  onPlace,
}: Props) {
  const binRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dragRef = useRef<{
    cardId: string;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const suppressClickUntil = useRef(0);
  const [drag, setDrag] = useState<{ cardId: string; dx: number; dy: number } | null>(
    null
  );
  const [selected, setSelected] = useState<string | null>(null);

  const unplaced = step.cards.filter((card) => !placements[card.id]);
  const hintCard = scaffold && !solved ? unplaced[0] : undefined;

  function binAt(x: number, y: number): string | null {
    for (const [binId, element] of Object.entries(binRefs.current)) {
      if (!element) continue;
      const rect = element.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        return binId;
      }
    }
    return null;
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>, cardId: string) {
    if (solved || placements[cardId]) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      cardId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const dragState = dragRef.current;
    if (!dragState) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (Math.abs(dx) + Math.abs(dy) > 8) dragState.moved = true;
    if (dragState.moved) setDrag({ cardId: dragState.cardId, dx, dy });
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    const dragState = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!dragState) return;
    if (!dragState.moved) return;
    suppressClickUntil.current = Date.now() + 300;
    const binId = binAt(event.clientX, event.clientY);
    if (binId) {
      setSelected(null);
      onPlace(dragState.cardId, binId);
    }
  }

  function handleCardClick(cardId: string) {
    // 拖拽结束可能不产生 click；用时间窗而不是布尔位，避免吞掉下一次点选
    if (Date.now() < suppressClickUntil.current) return;
    if (solved || placements[cardId]) return;
    setSelected((current) => (current === cardId ? null : cardId));
  }

  function handleBinClick(binId: string) {
    if (!selected || solved) return;
    const cardId = selected;
    setSelected(null);
    onPlace(cardId, binId);
  }

  return (
    <div className="classify">
      <div className="classify-bins">
        {step.bins.map((bin) => {
          const placed = step.cards.filter((card) => placements[card.id] === bin.id);
          const isHint = hintCard !== undefined && hintCard.binId === bin.id;
          return (
            <button
              key={bin.id}
              type="button"
              ref={(element) => {
                binRefs.current[bin.id] = element;
              }}
              className={[
                'classify-bin',
                selected ? 'classify-bin--open' : '',
                isHint ? 'classify-bin--hint' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => handleBinClick(bin.id)}
            >
              <span className="classify-bin__head">
                {bin.icon && <Icon name={bin.icon} size={28} />}
                <span className="classify-bin__label">{bin.label}</span>
              </span>
              <span className="classify-bin__cards">
                {placed.map((card) => (
                  <span className="classify-card classify-card--placed" key={card.id}>
                    {card.icon && <Icon name={card.icon} size={30} />}
                    <span className="classify-card__label">{card.label}</span>
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="classify-tray">
        {unplaced.map((card) => {
          const isWrong = wrongIds.some((key) => key.startsWith(`${card.id}@`));
          const isHint = hintCard?.id === card.id;
          const isDragging = drag?.cardId === card.id;
          return (
            <button
              key={card.id}
              type="button"
              className={[
                'classify-card',
                'classify-card--draggable',
                isWrong ? 'classify-card--wrong' : '',
                isHint ? 'classify-card--hint' : '',
                selected === card.id ? 'classify-card--selected' : '',
                isDragging ? 'classify-card--dragging' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={
                isDragging && drag
                  ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` }
                  : undefined
              }
              onPointerDown={(event) => handlePointerDown(event, card.id)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={() => {
                dragRef.current = null;
                setDrag(null);
              }}
              onClick={() => handleCardClick(card.id)}
            >
              {card.icon && <Icon name={card.icon} size={40} />}
              <span className="classify-card__label">{card.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
