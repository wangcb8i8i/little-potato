import { Fragment } from 'react';
import { displaySyllable } from '@/learn/pinyin';
import type { Item } from '@/learn/lesson';
import { SpeakerGlyph } from '@/components/Glyph';
import { ToneCurve } from '@/components/ToneCurve';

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
}: {
  item: Extract<Item, { kind: 'pick' }>;
  picked: string | null;
  onPick: (option: string) => void;
}) {
  return (
    <div className="pickrail">
      <div className="pickrail__line" />
      {item.options.map((option) => {
        const cls = [
          'pickrail__card',
          picked === option ? (option === item.answer ? 'is-right' : 'is-wrong') : '',
          picked && option === item.answer && option !== picked ? 'is-right' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button
            key={option}
            type="button"
            className={cls}
            onClick={() => onPick(option)}
            disabled={picked !== null}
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
 */
export function BlendBoard({
  item,
  sm,
  ym,
  onPick,
}: {
  item: Extract<Item, { kind: 'blend' }>;
  sm: string | null;
  ym: string | null;
  onPick: (side: 'sm' | 'ym', value: string) => void;
}) {
  const done = sm !== null && ym !== null;
  const made = done ? displaySyllable(`${sm}${ym}`) : null;
  return (
    <div className="board">
      <div className="siding">
        <span>声母</span>
        {item.smPool.map((value) => (
          <button
            key={value}
            type="button"
            className={sm === value ? 'blk is-picked' : 'blk'}
            onClick={() => onPick('sm', value)}
            disabled={done}
          >
            {value}
          </button>
        ))}
      </div>
      <div className="railbox">
        <div className="rail" />
        <div className="merge">
          <div className={sm ? 'slot is-on' : 'slot'}>{sm ?? '?'}</div>
          <span className="merge__arrow">+</span>
          <div className={ym ? 'slot is-on' : 'slot'}>{ym ?? '?'}</div>
          <span className="merge__arrow">→</span>
          <div className={done ? 'out is-on' : 'out'}>{made ?? '?'}</div>
        </div>
      </div>
      <div className="siding">
        <span>韵母</span>
        {item.ymPool.map((value) => (
          <button
            key={value}
            type="button"
            className={ym === value ? 'blk is-picked' : 'blk'}
            onClick={() => onPick('ym', value)}
            disabled={done}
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
 */
export function ToneBoard({
  item,
  at,
  tone,
  onPick,
}: {
  item: Extract<Item, { kind: 'tone' }>;
  at: number | null;
  tone: number | null;
  onPick: (part: 'at' | 'tone', value: number) => void;
}) {
  const done = at !== null && tone !== null;
  const shown = at !== null && tone !== null ? displaySyllable(`${item.base}${tone}`) : null;
  return (
    <>
      <div className="tone-letters">
        {item.letters.map((letter, i) => (
          <button
            key={`${letter}-${i}`}
            type="button"
            className={at === i ? 'letter is-picked' : 'letter'}
            onClick={() => onPick('at', i)}
            disabled={done}
          >
            {shown && done ? shown[i] : letter}
          </button>
        ))}
      </div>
      <div className="tone-marks">
        {TONES.map((mark, i) => (
          <button
            key={mark}
            type="button"
            className={tone === i + 1 ? 'mark is-picked' : 'mark'}
            onClick={() => onPick('tone', i + 1)}
            disabled={done}
            aria-label={`第 ${i + 1} 声`}
          >
            {/* 四个调号在 40px 上几乎分不出，用音高走向来分：孩子听的是走向，挑的也是走向 */}
            <ToneCurve tone={i + 1} />
            <b>{mark}</b>
          </button>
        ))}
      </div>
    </>
  );
}

/** 教：三块牌 + 一个结果，孩子跟着推一遍 */
export function TeachBoard({ card, onHear }: { card: { parts: string[]; display: string; speak: string; note: string }; onHear: () => void }) {
  return (
    <>
      <div className="tcard">
        {card.parts.length > 0 && <div className="tcard__parts">
          {card.parts.map((part, i) => (
            <Fragment key={`${part}-${i}`}>
              {i > 0 && <span className="tcard__plus">+</span>}
              <span className="tcard__block">{part}</span>
            </Fragment>
          ))}
        </div>}
        {card.parts.length > 0 && <span className="merge__arrow">→</span>}
        <div className="tcard__out">{card.display}</div>
      </div>
      <p className="tcard__note">{card.note}</p>
      <button type="button" className="tcard__hear" onClick={onHear}>
        <SpeakerGlyph size={22} /> 听一遍
      </button>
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
}: {
  options: string[];
  picked: string | null;
  answer: string;
  onPick: (ch: string) => void;
}) {
  return (
    <div className="charfield">
      {options.map((ch) => {
        const cls = [
          'charcard',
          picked === ch ? (ch === answer ? 'is-right' : 'is-wrong') : '',
          picked && ch === answer && ch !== picked ? 'is-right' : '',
        ]
          .filter(Boolean)
          .join(' ');
        return (
          <button key={ch} type="button" className={cls} onClick={() => onPick(ch)} disabled={picked !== null}>
            {ch}
          </button>
        );
      })}
    </div>
  );
}

/** 组字题面：两块 + 一个问号，问「合起来是什么字」 */
export function ComposePrompt({ parts }: { parts: string[] }) {
  return (
    <div className="compose">
      {parts.map((part, i) => (
        <Fragment key={`${part}-${i}`}>
          {i > 0 && <span className="tcard__plus">+</span>}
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
  options,
  chosen,
  onToggle,
  onSubmit,
  done,
  answer,
}: {
  radical: string;
  options: string[];
  chosen: string[];
  onToggle: (ch: string) => void;
  onSubmit: () => void;
  done: boolean;
  answer: string[];
}) {
  return (
    <>
      <div className="family-head">
        <span className="family-radical">{radical}</span>
        <span className="family-hint">哪些字带它</span>
      </div>
      <div className="charfield">
        {options.map((ch) => {
          const on = chosen.includes(ch);
          const cls = [
            'charcard is-small',
            on ? 'is-picked' : '',
            done ? (answer.includes(ch) ? 'is-right' : on ? 'is-wrong' : '') : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button key={ch} type="button" className={cls} onClick={() => onToggle(ch)} disabled={done}>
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
  onPick,
  disabled,
}: {
  options: number[];
  used: number[];
  onPick: (value: number) => void;
  disabled: boolean;
}) {
  return (
    <div className="numpad">
      {options.map((value, i) => {
        const taken = used.includes(value);
        return (
          <button
            key={`${value}-${i}`}
            type="button"
            className={taken ? 'numcard is-picked' : 'numcard'}
            onClick={() => onPick(value)}
            disabled={disabled || taken}
          >
            {value}
          </button>
        );
      })}
    </div>
  );
}

/** 补过程：算式里挖两个空，孩子填的是「怎么凑十」 */
export function StepsBoard({
  item,
  filled,
}: {
  item: Extract<Item, { kind: 'math-steps' }>;
  filled: number[];
}) {
  const slot = (i: number) => (filled[i] === undefined ? '?' : String(filled[i]));
  if (item.op === '+') {
    return (
      <div className="eq">
        {item.a} + <span className={filled[0] === undefined ? 'blank' : 'blank is-filled'}>{slot(0)}</span> +
        <span className={filled[1] === undefined ? 'blank' : 'blank is-filled'}>{slot(1)}</span> = ?
        <small>{item.a < 20 ? '先凑到 10' : '先凑到整十'}</small>
      </div>
    );
  }
  return (
    <div className="eq">
      {item.a} − <span className={filled[0] === undefined ? 'blank' : 'blank is-filled'}>{slot(0)}</span> −
      <span className={filled[1] === undefined ? 'blank' : 'blank is-filled'}>{slot(1)}</span> = ?
      <small>{item.a < 20 ? '先减到 10' : '先减到整十'}</small>
    </div>
  );
}

/** 填空：整道算式摆出来，空在等号右边 */
export function FillBoard({
  item,
  filled,
}: {
  item: Extract<Item, { kind: 'math-fill' | 'math-model' }>;
  filled: number[];
}) {
  return (
    <div className="eq">
      {item.a} {item.op === '+' ? '+' : '−'} {item.b} ={' '}
      <span className={filled[0] === undefined ? 'blank' : 'blank is-filled'}>
        {filled[0] === undefined ? '?' : filled[0]}
      </span>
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

/** 位值：两位数摆成两个槽，各自填一个数字 */
export function PlaceBoard({ slots }: { slots: (number | null)[] }) {
  return (
    <div className="place">
      <span className="place__label">十位</span>
      <span className={slots[0] === null ? 'place__slot' : 'place__slot is-filled'}>{slots[0] ?? '?'}</span>
      <span className="place__label">个位</span>
      <span className={slots[1] === null ? 'place__slot' : 'place__slot is-filled'}>{slots[1] ?? '?'}</span>
    </div>
  );
}
