/**
 * 开发期的图鉴（`?pics`）：48 个短语一次摊开，看"这个孩子认不认得"。
 *
 * 验收只能靠眼睛：图是不是一眼可辨、三种个数摆在一起能不能数清、
 * 大和小的差别够不够、两色能不能分开。这些没有一条能由脚本判定。
 */
import { useState } from 'react';
import { EN_LEVELS, EN_PICS } from '@/learn/enLesson';
import { Pic, SHAPES } from '@/components/Pics';
import { EnBoard } from '@/pages/Lesson2/EnBoard';
import { planEnLesson } from '@/learn/enPlan';

const EMPTY = { units: {}, retry: [], enteredAt: {}, visits: {} };

export function PicsPage() {
  const [picked, setPicked] = useState<string | null>(null);
  const plan = planEnLesson(EN_LEVELS[0], EMPTY, '2026-01-01', 1);
  const deck = plan.screens.find((s) => s.kind === 'item');
  const raw = deck?.kind === 'item' ? deck.item : null;
  const item = raw && (raw.kind === 'en-pick' || raw.kind === 'en-find') ? raw : null;

  return (
    <div className="pics">
      <h1>48 个短语</h1>
      {EN_LEVELS.map((level) => (
        <section key={level.id}>
          <h2>{level.title}</h2>
          <div className="pics__grid">
            {level.phrases.map((phrase) => (
              <figure key={phrase.text} className="pics__cell">
                <Pic phrase={phrase} />
                <figcaption>{phrase.text}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}

      <h1>16 个物体（各自本来的颜色）</h1>
      <div className="pics__grid pics__grid--objs">
        {Object.keys(SHAPES).map((obj) => (
          <figure key={obj} className="pics__cell">
            <Pic phrase={{ text: obj, obj, n: 1 }} />
            <figcaption style={{ color: EN_PICS.plain[obj] }}>{obj}</figcaption>
          </figure>
        ))}
      </div>

      <h1>一道题的样子</h1>
      {item ? (
        <div className="pics__board">
          <EnBoard item={item} picked={picked} onPick={setPicked} />
          <button type="button" onClick={() => setPicked(null)}>
            重来
          </button>
        </div>
      ) : null}
    </div>
  );
}
