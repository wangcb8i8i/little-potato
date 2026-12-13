import { Fragment, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { displaySyllable } from '@/learn/pinyin';
import type { Item } from '@/learn/lesson';
import { SpeakerGlyph } from '@/components/Glyph';
import { ToneCurve } from '@/components/ToneCurve';

/** 一题判完后的样子。选中态与判定态必须分开，否则「我选了什么」和「我答对了」在屏幕上是同一个绿。
 *  `replay` 是答错后的重演：把答案的路走一遍给孩子看，此时屏幕不接受输入。 */
/** locked：第一击之后的板子。锁住不让点，但不标对错——答案是第二击（重演）的事 */
export type Verdict = 'idle' | 'right' | 'wrong' | 'replay' | 'locked';

/** 题面的听筒：题目靠听，所以它必须一直是最大那个可点物 */
export function Ear({ onTap }: { onTap: () => void }) {
  return (
    <button type="button" className="ear" onClick={onTap} aria-label="再听一遍">
      <SpeakerGlyph size={26} />
    </button>
  );
}

/** 听音选形：几块牌子立在轨道边。候选是整个池子抽出来的六个，不是四选一。 */
export function PickBoard({
  item,
  picked,
  onPick,
  locked,
  narrowed,
}: {
  item: Extract<Item, { kind: 'pick' }>;
  picked: string | null;
  onPick: (option: string) => void;
  locked?: boolean;
  narrowed?: string[];
}) {
  return (
    <div className="pickrail">
      <div className="pickrail__line" />
      {item.options.map((option) => {
        const out = narrowed?.includes(option) ?? false;
        const cls = [
          'pickrail__card',
          out ? 'is-out' : '',
          picked === option ? (option === item.answer ? 'is-right' : 'is-wrong') : '',
          !locked && picked && option === item.answer && option !== picked ? 'is-right' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={option}
            type="button"
            className={cls}
            onClick={() => onPick(option)}
            disabled={locked || picked !== null || out}
          >
            <span>{option}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * 拼读：声母、韵母各点一块，撞到中间。
 * 不拖：平板上拖拽误触多，点两下比拖一次可靠；撞出来的结果一样是孩子自己拼的。
 * 判过之后颜色必须分开：撞出来的那块是「结果」，错的时候不能在绿里。
 */
export function BlendBoard({
  item,
  sm,
  ym,
  verdict,
  onPick,
  narrowedSm,
  narrowedYm,
}: {
  item: Extract<Item, { kind: 'blend' }>;
  sm: string | null;
  ym: string | null;
  verdict: Verdict;
  onPick: (side: 'sm' | 'ym', value: string) => void;
  narrowedSm?: string[];
  narrowedYm?: string[];
}) {
  const done = sm !== null && ym !== null;
  const made = done ? displaySyllable(`${sm}${ym}`) : null;
  const isOut = (side: 'sm' | 'ym', value: string) =>
    (side === 'sm' ? narrowedSm : narrowedYm)?.includes(value) ?? false;
  const blockClass = (side: 'sm' | 'ym', value: string) => {
    const picked = side === 'sm' ? sm === value : ym === value;
    const right = side === 'sm' ? item.answerSm === value : item.answerYm === value;
    if (verdict === 'wrong') {
      if (picked && !right) return 'blk is-wrong';
      if (right) return 'blk is-answer';
      return 'blk';
    }
    // 重演时那两块一直是绿的：孩子看到的不是「我又选了一次」，是「答案一直是这两块」
    if (verdict === 'replay') return right ? 'blk is-answer' : 'blk';
    if (isOut(side, value)) return 'blk is-out';
    return picked ? 'blk is-picked' : 'blk';
  };
  return (
    <div className={verdict === 'replay' ? 'board is-demo' : 'board'}>
      <div className="siding">
        <span>声母</span>
        {item.smPool.map((value) => (
          <button
            key={value}
            type="button"
            className={blockClass('sm', value)}
            onClick={() => onPick('sm', value)}
            disabled={done || isOut('sm', value)}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="railbox">
        <div className="merge">
          <div className={sm ? 'slot is-on' : 'slot'}>{sm ?? '?'}</div>
          <span className="merge__arrow">+</span>
          <div className={ym ? 'slot is-on' : 'slot'}>{ym ?? '?'}</div>
          <span className="merge__arrow">→</span>
          <div className={done ? (verdict === 'wrong' ? 'out is-wrong' : verdict === 'locked' ? 'out is-made' : 'out is-right') : 'out'}>
            {made ?? '?'}
          </div>
        </div>
      </div>
      <div className="siding">
        <span>韵母</span>
        {item.ymPool.map((value) => (
          <button
            key={value}
            type="button"
            className={blockClass('ym', value)}
            onClick={() => onPick('ym', value)}
            disabled={done || isOut('ym', value)}
          >
            {value}
          </button>
        ))}
      </div>
    </div>
  );
}

const TONES = ['ˉ', 'ˊ', 'ˇ', 'ˋ'];

/**
 * 标调：先点字母，再点调号。两下都在孩子手里，没有「从四个里蒙一个」的余地——
 * 位置和调号各错一次都算错。
 * 判错时字母上显示的是**正确**的调，孩子看到的不能是「他刚拼出来的那个错字」。
 */
export function ToneBoard({
  item,
  at,
  tone,
  verdict,
  onPick,
  narrowed,
}: {
  item: Extract<Item, { kind: 'tone' }>;
  at: number | null;
  tone: number | null;
  verdict: Verdict;
  onPick: (part: 'at' | 'tone', value: number) => void;
  /** 第一击之后划掉的调号 */
  narrowed?: string[];
}) {
  const done = at !== null && tone !== null;
  /** 判错与重演都要把**正确**的调摆出来：他看到的不能是他刚拼出的那个错字 */
  const wrong = verdict === 'wrong' || verdict === 'replay';
  const shownTone = wrong ? item.answer.tone : tone;
  const shown = done && shownTone !== null ? displaySyllable(`${item.base}${shownTone}`) : null;
  const letterClass = (i: number) => {
    if (wrong) {
      if (at === i) return i === item.answer.at ? 'letter is-answer' : 'letter is-wrong';
      return i === item.answer.at ? 'letter is-answer' : 'letter';
    }
    return at === i ? 'letter is-picked' : 'letter';
  };
  const markClass = (i: number) => {
    if (wrong) {
      if (tone === i) return i === item.answer.tone ? 'mark is-answer' : 'mark is-wrong';
      return i === item.answer.tone ? 'mark is-answer' : 'mark';
    }
    return tone === i ? 'mark is-picked' : 'mark';
  };
  return (
    <>
      <div className="tone-letters">
        {item.letters.map((letter, i) => (
          <button
            key={`${letter}-${i}`}
            type="button"
            className={letterClass(i)}
            onClick={() => onPick('at', i)}
            disabled={done}
          >
            {shown && done ? shown[i] : letter}
          </button>
        ))}
      </div>
      <div className="tone-marks">
        {TONES.map((mark, i) => {
          const out = narrowed?.includes(String(i + 1)) ?? false;
          return (
            <button
              key={mark}
              type="button"
              className={out ? `${markClass(i + 1)} is-out` : markClass(i + 1)}
              onClick={() => onPick('tone', i + 1)}
              disabled={done || out}
              aria-label={`第 ${i + 1} 声`}
            >
              {/* 四个调号在 40px 上几乎分不出，用音高走向来分：孩子听的是走向，挑的也是走向 */}
              <ToneCurve tone={i + 1} />
              <b>{mark}</b>
            </button>
          );
        })}
      </div>
    </>
  );
}

/**
 * 词里的第几声：圈出那个字，让他只判一个维度。
 * 孤立三声在音源里是平的，只有放进词里才听得出拐弯——所以三声只能这样考。
 */
export function ToneWordBoard({
  item,
  value,
  verdict,
  narrowed,
  onPick,
}: {
  item: Extract<Item, { kind: 'tone-word' }>;
  value: number | null;
  verdict: Verdict;
  narrowed: string[];
  onPick: (tone: number) => void;
}) {
  return (
    <>
      <div className="tone-word">
        {[...item.word].map((ch, i) => (
          <span key={`${ch}-${i}`} className={i === item.at ? 'tone-word__ch is-target' : 'tone-word__ch'}>
            {ch}
          </span>
        ))}
      </div>
      <div className="tone-marks">
        {TONES.map((mark, i) => {
          const out = narrowed.includes(String(i + 1));
          const picked = value === i + 1;
          const cls = [
            'mark',
            out ? 'is-out' : '',
            picked ? (verdict === 'wrong' || verdict === 'replay' ? 'is-wrong' : 'is-picked') : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={mark}
              type="button"
              className={cls}
              onClick={() => onPick(i + 1)}
              disabled={value !== null || out}
              aria-label={`第 ${i + 1} 声`}
            >
              <ToneCurve tone={i + 1} />
              <b>{mark}</b>
            </button>
          );
        })}
      </div>
    </>
  );
}

/**
 * 教：三块牌 + 一个结果，孩子跟着推一遍。
 *
 * 块本身能点：点哪块念哪块。只把结果念出来等于先看答案不讲解，
 * 「为什么是它」得从他听见那几块开始。
 *
 * 识字卡走另一半：一个结果（字）+ 它的词。词是这一科要教的东西，
 * 不是角落里的装饰——所以它和字同在一行大字里，每个词都能单独点听。
 */
/**
 * 十格阵：两行五格。凑十与退位讲的就是「差几个到十」，
 * 这句话他听不懂，但格子里空着几格，他数得清。
 *
 * 四种点各有各的样子：原本在十里的（墨）、后来搬进来的（橙，记号色）、
 * 拿走的（空心的，划一道）、还没进来的（虚线空格）。
 */
export type FrameState = {
  /** 格子里原本摆着的点 */
  inside: number;
  /** 格子里空着的那几格 */
  empty?: number;
  /** 格子外面另摆的点 */
  extra?: number;
  /** 补进空格里的点（凑十时搬进来的） */
  arrived?: number;
  /** 后来加在格子外面的点 */
  added?: number;
  /** 从格子里拿走的点 */
  goneInside?: number;
  /** 从格子外面拿走的点 */
  goneExtra?: number;
};

export function TenFrame({
  inside,
  empty = 0,
  extra = 0,
  arrived = 0,
  added = 0,
  goneInside = 0,
  goneExtra = 0,
}: FrameState) {
  const cells = Array.from({ length: 10 }, (_, i) => i);
  return (
    <div className="frame" aria-hidden>
      <div className="frame__cells">
        {cells.map((i) => {
          const filled = i < inside;
          const hollow = !filled && i < inside + empty;
          if (filled) {
            const gone = i >= inside - Math.min(goneInside, inside);
            return (
              <span key={i} className="frame__cell is-on">
                <i className={gone ? 'frame__dot is-gone' : 'frame__dot'} />
              </span>
            );
          }
          if (!hollow) return <span key={i} className="frame__cell" />;
          const came = i < inside + Math.min(arrived, empty);
          return (
            <span key={i} className="frame__cell is-empty">
              {came && <i className="frame__dot is-new" />}
            </span>
          );
        })}
      </div>
      {extra + added > 0 && (
        <div className="frame__loose">
          {Array.from({ length: extra + added }, (_, i) => {
            const late = i >= extra;
            const gone = !late && i < Math.min(goneExtra, extra);
            return (
              <span key={i} className="frame__cell is-on">
                <i
                  className={['frame__dot', gone ? 'is-gone' : '', late ? 'is-new' : '']
                    .filter(Boolean)
                    .join(' ')}
                />
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TeachBoard({
  card,
  onHearPart,
  onHearWord,
  onHearExample,
  onHearWay,
}: {
  card: {
    parts: string[];
    sep?: string;
    display: string[];
    outSep?: string;
    speak: string;
    note: string;
    py?: string;
    words?: { text: string; py?: string; speak: string; said: string }[];
    example?: string;
    ways?: { name: string; say: string; steps: string[] }[];
    frame?: FrameState;
    picture?: { letter?: string };
  };
  onHearPart?: (part: string, index: number) => void;
  onHearWord?: (word: { text: string; py?: string; speak: string; said: string }) => void;
  onHearExample?: () => void;
  onHearWay?: (way: { name: string; say: string; steps: string[] }) => void;
}) {
  return (
    <>
      <div className={card.picture ? 'tcard is-en' : 'tcard'}>
        {card.parts.length > 0 && <div className="tcard__parts">
          {card.parts.map((part, i) => (
            <Fragment key={`${part}-${i}`}>
              {i > 0 && <span className="tcard__sep">{card.sep ?? '+'}</span>}
              {onHearPart ? (
                <button type="button" className="tcard__block" onClick={() => onHearPart(part, i)}>
                  {part}
                </button>
              ) : (
                <span className="tcard__block">{part}</span>
              )}
            </Fragment>
          ))}
        </div>}
        {card.parts.length > 0 && <span className="merge__arrow">→</span>}
        <div className="tcard__parts">
          {card.display.map((block, i) => (
            <Fragment key={`${block}-${i}`}>
              {i > 0 && <span className="tcard__sep">{card.outSep ?? card.sep ?? '+'}</span>}
              <span className="tcard__out">{block}</span>
            </Fragment>
          ))}
        </div>
      </div>
      {card.frame && <TenFrame {...card.frame} />}
      {card.py && <p className="tcard__py">{card.py}</p>}
      {card.ways && (
        <div className="ways">
          {card.ways.map((way) => (
            <button
              key={way.name}
              type="button"
              className="ways__one"
              onClick={() => onHearWay?.(way)}
              disabled={!onHearWay}
            >
              <span className="ways__name">{way.name}</span>
              {way.steps.map((step) => (
                <span key={step} className="ways__step">
                  {step}
                </span>
              ))}
              <SpeakerGlyph size={16} />
            </button>
          ))}
        </div>
      )}
      {card.example && (
        <button type="button" className="tcard__say" onClick={onHearExample} disabled={!onHearExample}>
          {card.example}
          <SpeakerGlyph size={16} />
        </button>
      )}
      {card.words && (
        <div className="tcard__words">
          {card.words.map((word) => (
            <button
              key={word.text}
              type="button"
              className="tcard__word"
              onClick={() => onHearWord?.(word)}
              disabled={!onHearWord}
            >
              <b>{word.text}</b>
              {word.py && <span className="tcard__word-py">{word.py}</span>}
              <SpeakerGlyph size={18} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- 识字 ---------- */

/** 六个字的场：字要大，孩子靠形状认，不靠位置记 */
export function CharField({
  options,
  picked,
  answer,
  onPick,
  locked,
  narrowed,
}: {
  options: string[];
  picked: string | null;
  answer: string;
  onPick: (ch: string) => void;
  locked?: boolean;
  narrowed?: string[];
}) {
  return (
    <div className="charfield">
      {options.map((ch) => {
        const out = narrowed?.includes(ch) ?? false;
        const cls = [
          'charcard',
          out ? 'is-out' : '',
          picked === ch ? (ch === answer ? 'is-right' : 'is-wrong') : '',
          !locked && picked && ch === answer && ch !== picked ? 'is-right' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button key={ch} type="button" className={cls} onClick={() => onPick(ch)} disabled={locked || picked !== null || out}>
            {ch}
          </button>
        );
      })}
    </div>
  );
}

/**
 * 拼词：把字牌推到格子里。
 *
 * 拖是主路——「拿起来、推过去」才有做出的手感；但**点一下照样作数**：
 * 平板上拖拽误触多（见拼读那块的注释），误拖不能把孩子卡在屏上。
 * 拖到一半松在空处 = 收回托盘，不是判定。
 */
export function BuildBoard({
  item,
  built,
  verdict,
  onFill,
  onPlace,
  onRemove,
  drop,
  narrowed,
}: {
  item: Extract<Item, { kind: 'char-build' }>;
  built: (string | null)[];
  verdict: Verdict;
  onFill: (ch: string) => void;
  onPlace: (ch: string, index: number) => void;
  onRemove: (index: number) => void;
  /** 没接住：他拼的那个词掉下去（不是被划掉，是掉在它嘴边没人接） */
  drop?: boolean;
  /** 第一击之后划掉的干扰块 */
  narrowed?: string[];
}) {
  const [ghost, setGhost] = useState<{ ch: string; x: number; y: number } | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const drag = useRef<{ ch: string; from: number | null; moved: boolean; x: number; y: number } | null>(null);
  /** 上一次由指针手势处理的时间：同一次落下会再补一个 click，别让它判两次 */
  const handled = useRef(0);
  const locked = verdict !== 'idle';
  const full = item.chars.every((_, i) => built[i]);

  const slotAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest('[data-slot]');
    return el ? Number(el.getAttribute('data-slot')) : null;
  };

  const down = (ch: string, from: number | null) => (event: React.PointerEvent) => {
    if (locked) return;
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    drag.current = { ch, from, moved: false, x: event.clientX, y: event.clientY };
    setGhost({ ch, x: event.clientX, y: event.clientY });
  };

  const move = (event: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(event.clientX - d.x, event.clientY - d.y) > 6) d.moved = true;
    setGhost({ ch: d.ch, x: event.clientX, y: event.clientY });
    setOver(slotAt(event.clientX, event.clientY));
  };

  const up = (event: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const target = slotAt(event.clientX, event.clientY);
    setGhost(null);
    setOver(null);

    // 没动过 = 点：填下一个空，或者把槽里的拿回来
    if (!d.moved) {
      handled.current = Date.now();
      if (d.from === null) onFill(d.ch);
      else onRemove(d.from);
      return;
    }
    if (target !== null) onPlace(d.ch, target);
    else if (d.from !== null) onRemove(d.from);
  };

  /**
   * 键盘与读屏走的是 click，不走指针手势。
   * 只认 pointerdown/up 的话，这两条路会一起失灵——真手指没问题，替代输入全是死的。
   */
  const tap = (ch: string, from: number | null) => {
    if (locked) return;
    if (Date.now() - handled.current < 350) return;
    if (from === null) onFill(ch);
    else onRemove(from);
  };

  return (
    <>
      <div className={drop ? 'build is-drop' : 'build'}>
        {item.chars.map((want, i) => {
          const ch = built[i] ?? null;
          const cls = [
            'build__slot',
            ch ? 'is-on' : '',
            over === i ? 'is-over' : '',
            (verdict === 'wrong' || verdict === 'replay') && ch ? (ch === want ? 'is-right' : 'is-wrong') : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={i}
              type="button"
              data-slot={i}
              className={cls}
              aria-label={ch ? `第 ${i + 1} 格：${ch}` : `第 ${i + 1} 格，空着`}
              onPointerDown={down(ch ?? want, ch ? i : null)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onClick={() => tap(ch ?? want, ch ? i : null)}
              disabled={locked && !ch}
            >
              {ch ?? '?'}
            </button>
          );
        })}
      </div>
      <div className="charfield">
        {item.blocks.map((ch, i) => {
          const taken = built.includes(ch);
          const out = narrowed?.includes(ch) ?? false;
          return (
            <button
              key={`${ch}-${i}`}
              type="button"
              className={['charcard', taken ? 'is-picked' : '', out ? 'is-out' : ''].filter(Boolean).join(' ')}
              onPointerDown={taken || out || full || locked ? undefined : down(ch, null)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              onClick={() => tap(ch, null)}
              disabled={taken || out || full || locked}
            >
              {ch}
            </button>
          );
        })}
      </div>
      {/* 跟着手指走的那张牌挂在 body 上：题面区整体缩过一档时，任何祖先的 transform
          都会把 fixed 变成「相对祖先」，牌就会离开手指 */}
      {ghost &&
        createPortal(
          <span className="build__ghost" style={{ left: ghost.x, top: ghost.y }} aria-hidden>
            {ghost.ch}
          </span>,
          document.body,
        )}
    </>
  );
}

/** 组字题面：两块 + 一个问号，问「合起来是什么字」 */
export function ComposePrompt({ parts }: { parts: string[] }) {
  return (
    <div className="compose">
      {parts.map((part, i) => (
        <Fragment key={`${part}-${i}`}>
          {i > 0 && <span className="tcard__sep">+</span>}
          <span className="tcard__block">{part}</span>
        </Fragment>
      ))}
      <span className="merge__arrow">=</span>
      <span className="tcard__out is-blank">?</span>
    </div>
  );
}

/** 归族：点出所有带这个偏旁的字，再一次交 */
export function FamilyBoard({
  radical,
  caption = '哪些字带它',
  options,
  chosen,
  onToggle,
  onSubmit,
  done,
  answer,
  narrowed,
}: {
  radical: string;
  caption?: string;
  options: string[];
  chosen: string[];
  onToggle: (ch: string) => void;
  onSubmit: () => void;
  done: boolean;
  answer: string[];
  /** 第一击之后划掉的干扰字（归族不划，只有同音字用） */
  narrowed?: string[];
}) {
  return (
    <>
      <div className="family-head">
        <span className="family-radical">{radical}</span>
        <span className="family-hint">{caption}</span>
      </div>
      <div className="charfield">
        {options.map((ch) => {
          const on = chosen.includes(ch);
          const out = narrowed?.includes(ch) ?? false;
          const cls = [
            'charcard is-small',
            on ? 'is-picked' : '',
            out ? 'is-out' : '',
            done ? (answer.includes(ch) ? 'is-right' : on ? 'is-wrong' : '') : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button key={ch} type="button" className={cls} onClick={() => onToggle(ch)} disabled={done || out}>
              {ch}
            </button>
          );
        })}
      </div>
      {!done && (
        <button type="button" className="go-on" onClick={onSubmit} disabled={!chosen.length}>
          就这几个
        </button>
      )}
    </>
  );
}

/* ---------- 算术 ---------- */

/** 数字板：从一块板上拿一个数，不是从四个选项里挑（候选 6 个，且干扰同量级） */
export function NumberPad({
  options,
  used,
  usedIdx,
  onPick,
  disabled,
  narrowed,
}: {
  options: number[];
  used: number[];
  /** 已用掉的牌子下标：两个空要填同一个数时，同值的另一张还该能点 */
  usedIdx?: number[];
  onPick: (value: number) => void;
  disabled: boolean;
  narrowed?: string[];
}) {
  return (
    <div className="numpad">
      {options.map((value, i) => {
        const taken = usedIdx ? usedIdx.includes(i) : used.includes(value);
        const out = narrowed?.includes(String(value)) ?? false;
        return (
          <button
            key={`${value}-${i}`}
            type="button"
            className={out ? 'numcard is-out' : taken ? 'numcard is-picked' : 'numcard'}
            onClick={() => onPick(value)}
            disabled={disabled || taken || out}
          >
            {value}
          </button>
        );
      })}
    </div>
  );
}

/** 补过程：算式左边是原题，右边是凑十的走法——被拆的那个数必须出现在题面上 */
export function StepsBoard({
  item,
  filled,
  verdict,
}: {
  item: Extract<Item, { kind: 'math-steps' }>;
  filled: number[];
  verdict: Verdict;
}) {
  const slot = (i: number) => (filled[i] === undefined ? '?' : String(filled[i]));
  const blank = (i: number) => {
    if (filled[i] === undefined) return <span className="blank">?</span>;
    const wrong = verdict === 'wrong' && filled[i] !== item.steps[i];
    return <span className={wrong ? 'blank is-wrong' : 'blank is-filled'}>{slot(i)}</span>;
  };
  const sign = item.op === '+' ? '+' : '−';
  /**
   * 帧跟着他填的那个数动：凑十搬进来的点是橙的，退位拿走的点划一道。
   * 这一步不是装饰——「先凑到 10」这句话他读不懂，能读懂的只有格子。
   */
  const frame = frameOfSteps(item, filled);
  return (
    <div className="eq eq--steps">
      <span className="eq__given">
        {item.a} {sign} {item.b}
      </span>
      {/* 等号跟着后半截：窄屏断行时第二行从「=」开始，不会读成另一道题 */}
      <span className="eq__work">
        = {item.a} {sign} {blank(0)} {sign} {blank(1)}
      </span>
      {frame && <TenFrame {...frame} />}
    </div>
  );
}

/**
 * 两步题的那张帧：只画得出一个十的时候（20 以内）。
 *
 * 凑十：八是原本的，两个空格是缺口；填了第一个数，空格里就搬进来两个点。
 * 退位：十在格子里、零头在外面；先减零头，外面那几个就划掉，再减格子里那几个。
 * 一百以内要两副十格阵，画不好就不画——宁可不给，不给一张错的图。
 */
function frameOfSteps(item: Extract<Item, { kind: 'math-steps' }>, filled: number[]): FrameState | null {
  if (item.a > 20 || item.b > 20) return null;
  const [first, second] = filled;
  if (item.op === '+') {
    const base = item.a % 10 === 0 ? 10 : item.a;
    const need = 10 - base;
    return {
      inside: base,
      empty: need,
      arrived: first === undefined ? 0 : Math.min(first, need),
      added: second ?? 0,
    };
  }
  const extra = item.a % 10;
  return {
    inside: Math.min(item.a, 10),
    extra,
    goneExtra: first === undefined ? 0 : Math.min(first, extra),
    goneInside: second ?? 0,
  };
}

/** 填空：整道算式摆出来，空在等号右边 */
export function FillBoard({
  item,
  filled,
  verdict,
}: {
  item: Extract<Item, { kind: 'math-fill' | 'math-model' }>;
  filled: number[];
  verdict: Verdict;
}) {
  const wrong = verdict === 'wrong' && filled[0] !== undefined && filled[0] !== item.answer;
  return (
    <div className="eq">
      {item.a} {item.op === '+' ? '+' : '−'} {item.b} ={' '}
      <span className={wrong ? 'blank is-wrong' : filled[0] === undefined ? 'blank' : 'blank is-filled'}>
        {filled[0] === undefined ? '?' : filled[0]}
      </span>
    </div>
  );
}

/**
 * 凑十找朋友：整道题只留一个空——「还差几才凑成整十」。
 *
 * 空在第二个加数/减数上，凑到的那个整十数是给定的：孩子要算的是缺口，
 * 不是结果。这就是补过程题的第一步，单独抽出来问。
 */
export function PairBoard({
  item,
  filled,
  verdict,
}: {
  item: Extract<Item, { kind: 'math-pair' }>;
  filled: number[];
  verdict: Verdict;
}) {
  const sign = item.op === '+' ? '+' : '−';
  const wrong = verdict === 'wrong' && filled[0] !== undefined && filled[0] !== item.answer;
  return (
    <div className="eq">
      {item.a} {sign}{' '}
      <span className={wrong ? 'blank is-wrong' : filled[0] === undefined ? 'blank' : 'blank is-filled'}>
        {filled[0] === undefined ? '?' : filled[0]}
      </span>{' '}
      = {item.target}
    </div>
  );
}

/** 建模：先读一句话，再定用加还是用减 */
export function ModelPrompt({
  text,
  op,
  onOp,
  disabled,
}: {
  text: string;
  op: '+' | '-' | null;
  onOp: (op: '+' | '-') => void;
  disabled: boolean;
}) {
  return (
    <>
      <p className="story">{text}</p>
      <div className="oprow">
        <button
          type="button"
          className={op === '+' ? 'opcard is-picked' : 'opcard'}
          onClick={() => onOp('+')}
          disabled={disabled}
          aria-label="用加法"
        >
          ＋
        </button>
        <button
          type="button"
          className={op === '-' ? 'opcard is-picked' : 'opcard'}
          onClick={() => onOp('-')}
          disabled={disabled}
          aria-label="用减法"
        >
          −
        </button>
      </div>
    </>
  );
}

/** 一捆十根：十位那个空位长什么样 */
function BundleIcon() {
  return (
    <svg className="place__icon" viewBox="0 0 44 44" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={9 + i * 6} y={7} width={4.6} height={30} rx={2.3} fill="#d3a860" />
      ))}
      <rect x={6} y={19} width={32} height={6} rx={3} fill="#8a7550" />
    </svg>
  );
}

/** 一根：个位那个空位长什么样 */
function StickIcon() {
  return (
    <svg className="place__icon" viewBox="0 0 44 44" aria-hidden>
      <rect x={19.7} y={7} width={4.6} height={30} rx={2.3} fill="#d3a860" />
    </svg>
  );
}

/**
 * 反向位值：几捆十根 + 几根 → 选这个数。
 * 数量用图标摆出来、不写数字：写成「5 ┆ 1」就算不懂位值也能从左到右读出 51，这道题就白出了。
 */
export function PlaceRevBoard({ tens, ones, verdict }: { tens: number; ones: number; verdict: Verdict }) {
  return (
    <div className="place place--rev" aria-label={`${tens} 个十，${ones} 个一`}>
      <div className="place__parts">
        <div className="place__group">
          {Array.from({ length: tens }, (_, i) => (
            <BundleIcon key={`b${i}`} />
          ))}
        </div>
        <span className="place__divider" aria-hidden />
        <div className="place__group">
          {Array.from({ length: ones }, (_, i) => (
            <StickIcon key={`s${i}`} />
          ))}
        </div>
      </div>
      <div className={verdict === 'right' ? 'place__slot is-filled' : verdict === 'wrong' ? 'place__slot is-wrong' : 'place__slot'}>
        ?
      </div>
    </div>
  );
}

/** 位值：46 常驻当锥，两个空位用「一捆十根 / 一根」说明位——这两件事都不靠认字 */
export function PlaceBoard({ slots, value, verdict }: { slots: (number | null)[]; value: number; verdict: Verdict }) {
  const want = [Math.floor(value / 10), value % 10];
  const cls = (i: number) => {
    if (slots[i] === null) return 'place__slot';
    if (verdict === 'wrong' && slots[i] !== want[i]) return 'place__slot is-wrong';
    return 'place__slot is-filled';
  };
  return (
    <div className="place">
      <div className="place__value">{value}</div>
      <div className="place__slots">
        <div className="place__cell">
          <BundleIcon />
          <span className={cls(0)}>{slots[0] ?? '?'}</span>
        </div>
        <div className="place__cell">
          <StickIcon />
          <span className={cls(1)}>{slots[1] ?? '?'}</span>
        </div>
      </div>
    </div>
  );
}
