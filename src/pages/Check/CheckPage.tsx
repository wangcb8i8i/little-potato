import { useMemo, useState } from 'react';
import { buildCheck, CHECK_NODES, type CheckNodeId } from '@/learn/checks';
import type { CheckRecord } from '@/learn/types';
import { todayKey } from '@/learn/state';
import { CheckGlyph, RetryGlyph } from '@/components/Glyph';

type Props = {
  node: CheckNodeId;
  learnedBy: number;
  onDone: (record: CheckRecord) => void;
  onExit: () => void;
};

const DRAFT_KEY = 'child-learning.check.draft';

type Draft = { node: CheckNodeId; index: number; passed: number; missed: string[] };

function readDraft(node: CheckNodeId): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as Draft;
    return draft.node === node && draft.index > 0 ? draft : null;
  } catch {
    return null;
  }
}

function saveDraft(draft: Draft): void {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

function clearDraft(): void {
  localStorage.removeItem(DRAFT_KEY);
}

export function CheckPage({ node, learnedBy, onDone, onExit }: Props) {
  const meta = CHECK_NODES.find((item) => item.id === node)!;
  const items = useMemo(() => buildCheck(node, learnedBy), [node, learnedBy]);
  const [draft, setDraft] = useState<Draft | null>(() => readDraft(node));
  const [index, setIndex] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [passed, setPassed] = useState(0);
  const [finished, setFinished] = useState(false);

  const current = items[index];
  const progress = Math.round((index / items.length) * 100);

  function answer(ok: boolean) {
    const nextPassed = passed + (ok ? 1 : 0);
    const nextMissed = ok ? missed : [...missed, current.prompt];
    setPassed(nextPassed);
    setMissed(nextMissed);
    if (index + 1 >= items.length) {
      clearDraft();
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    // 每题落一次草稿：中途退出（或孩子来抢平板）还能接着做
    saveDraft({ node, index: index + 1, passed: nextPassed, missed: nextMissed });
  }

  if (draft) {
    return (
      <div className="check check--done">
        <p className="check__eyebrow">{meta.title}</p>
        <p className="check__hint">
          上次做到 {draft.index} / {items.length}
        </p>
        <div className="check__actions">
          <button
            type="button"
            className="check__btn check__btn--retry"
            onClick={() => {
              clearDraft();
              setDraft(null);
              setIndex(0);
              setPassed(0);
              setMissed([]);
            }}
          >
            重头来
          </button>
          <button
            type="button"
            className="check__btn check__btn--pass"
            onClick={() => {
              setIndex(draft.index);
              setPassed(draft.passed);
              setMissed(draft.missed);
              setDraft(null);
            }}
          >
            接着做
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const record: CheckRecord = {
      node,
      date: todayKey(),
      passed,
      total: items.length,
      missed,
    };
    return (
      <div className="check check--done">
        <p className="check__eyebrow">{meta.title}</p>
        <p className="check__score">
          {passed} / {items.length}
        </p>
        {missed.length > 0 ? (
          <>
            <p className="check__hint">需要再练的：</p>
            <p className="check__missed">{missed.join('　')}</p>
          </>
        ) : (
          <p className="check__hint">全部通过。不用加练，继续按排期走。</p>
        )}
        <button type="button" className="check__primary" onClick={() => onDone(record)}>
          保存并返回
        </button>
      </div>
    );
  }

  return (
    <div className="check">
      <header className="check__bar">
        <span className="check__eyebrow">{meta.title}</span>
        <span className="check__count">
          {index + 1} / {items.length}
        </span>
        <button type="button" className="check__exit" onClick={onExit}>
          退出
        </button>
      </header>
      <div className="check__progress">
        <span style={{ width: `${progress}%` }} />
      </div>

      <main className="check__stage">
        <p className={`check__prompt ${current.kind === 'char' ? 'is-char' : ''}`}>{current.prompt}</p>
        <p className="check__hint">{current.hint}</p>
      </main>

      <div className="check__actions">
        <button type="button" className="check__btn check__btn--retry" onClick={() => answer(false)}>
          <RetryGlyph size={30} />
          再练
        </button>
        <button type="button" className="check__btn check__btn--pass" onClick={() => answer(true)}>
          <CheckGlyph size={34} />
          过
        </button>
      </div>
    </div>
  );
}
