/**
 * 英语科出题：一关三句，每句先听清一次、再接一次，前后各一次「跟着说」。
 *
 * 三个动作就是这一科的全部：
 *   说  en-say   他说一句，屏幕把他的声音放回给他听（不判对错，也不记花）
 *   听清 en-ear   听一句，从三条里点出跟它一模一样的那条（差一个音就错）
 *   听懂 en-turn  听小豆说完，点出这时候该接的那句
 *
 * 一条硬规矩：屏幕上不出现英文。选项是三条声音，点下去才响——认字的那条路从一开始就堵死。
 * 所以这里不带 JSON：自检与音频枚举都在 Node 里跑，数据由调用方装进来。
 */
import { lineOf, turnOf, unitsOfEn, teachLinesOf, type EnLevel } from './enScene.ts';
import { pickTargets, retryOf, unitKey, type Book } from './progress.ts';
import { rng } from './rng.ts';
import type { Item, Plan, Screen } from './lesson.ts';

export type EnItem = Extract<Item, { kind: 'en-ear' | 'en-turn' | 'en-say' }>;

/** 一关考几句：三句听清 + 三句接话 */
const LINES_PER_LESSON = 3;
/** 收尾再说几句：练完再说一遍，这时候他自己就能听出差别 */
const SAY_BACK = 2;

function shuffled<T>(list: readonly T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function earItem(level: EnLevel, text: string, rand: () => number, id: string): EnItem | null {
  const line = lineOf(level, text);
  if (!line || line.near.length < 2) return null;
  const options = [line.text, ...line.near.slice(0, 2).map((near) => near.text)];
  const why: Record<string, string> = {};
  for (const near of line.near) why[near.text] = near.why;
  return {
    kind: 'en-ear',
    id,
    unit: unitKey('en', text),
    levelId: level.id,
    speak: line.text,
    speakZh: line.zh,
    options: shuffled(options, rand),
    answer: line.text,
    why,
  };
}

function turnItem(level: EnLevel, text: string, rand: () => number, id: string): EnItem | null {
  const turn = turnOf(level, text);
  if (!turn) return null;
  const options = shuffled([...new Set(level.lines.map((line) => line.text))], rand);
  if (options.length < 2) return null;
  const when: Record<string, string> = {};
  for (const line of level.lines) when[line.text] = line.when;
  return {
    kind: 'en-turn',
    id,
    unit: unitKey('en', text),
    levelId: level.id,
    ask: turn.ask,
    askZh: turn.zh,
    speak: turn.ask,
    options,
    answer: turn.answer,
    when,
  };
}

export function sayItem(level: EnLevel, text: string, teach: boolean, id: string): EnItem {
  return {
    kind: 'en-say',
    id,
    unit: unitKey('en', text),
    levelId: level.id,
    speak: text,
    zh: lineOf(level, text)?.zh ?? '',
    ask: turnOf(level, text)?.ask,
    askZh: turnOf(level, text)?.zh,
    teach,
  };
}

/** 回炉换一个动作：听清之后接一次，接错了回去听清 */
export function retryEn(level: EnLevel, item: EnItem, rand: () => number, id: string): EnItem {
  const text = item.kind === 'en-say' ? item.speak : item.answer;
  const other = item.kind === 'en-ear' ? turnItem(level, text, rand, id) : earItem(level, text, rand, id);
  return other ?? earItem(level, text, rand, id) ?? turnItem(level, text, rand, id) ?? sayItem(level, text, false, id);
}

/**
 * 答错之后只说差在哪，不说答案。
 *
 * 听清题有手写的诊断（「少听了一个 don't」）——机器算不出「孩子会把哪两个音听混」，
 * 算得出的是「差几个字母」，而只差一个字母的两句，孩子根本听不出是差一个。
 * 接话题只说这句不属于这个场合。
 */
export function enHint(item: Item, picked: string): string | null {
  if (item.kind === 'en-ear') return item.why[picked] ?? '再听一遍，尾巴不一样';
  if (item.kind === 'en-turn') {
    const when = item.when[picked];
    return when ? `这时候不是在${when}` : null;
  }
  return null;
}

/**
 * 排一趟：教（跟着说）→ 听清 → 接话，交替 → 收（再说一遍）。
 *
 * 首尾两次「说」都不记花、不动进度：没有语音识别，自评不是测量，是让他听见自己。
 */
export function planEnLesson(level: EnLevel, book: Book, today: string, seed: number, teach = true): Plan {
  const rand = rng(seed + 97);
  const units = unitsOfEn(level);
  const retry = retryOf(book, units, 'en');
  const skip = new Set(retry);
  const fresh = pickTargets(book, units, today, Math.max(0, LINES_PER_LESSON - retry.length), skip, 'en', rand);
  const targets = [...retry.slice(0, LINES_PER_LESSON), ...fresh].slice(0, LINES_PER_LESSON);

  const screens: Screen[] = [];
  const teachTexts = teach && level.teach !== false ? teachLinesOf(level, (text) => {
    const unit = book.units[unitKey('en', text)];
    return (unit?.state ?? 'learning') === 'held';
  }) : [];
  for (const line of teachTexts) {
    screens.push({ kind: 'item', item: sayItem(level, line.text, true, `${level.id}-say-${line.text}`), index: screens.length, retry: false, untracked: true });
  }

  let judged = 0;
  targets.forEach((text, i) => {
    // 先听清再接话：没听清就接，他只能猜这句在说什么
    for (const make of [earItem, turnItem]) {
      const item = make(level, text, rand, `${level.id}-${i}-${make === earItem ? 'ear' : 'turn'}`);
      if (!item) continue;
      judged += 1;
      screens.push({ kind: 'item', item, index: screens.length, retry: false });
    }
  });

  // 收：练完再说一遍，这次他自己对比。说过的句子挑不稳的，稳的留给下一关
  const weakest = [...targets].sort((a, b) => {
    const left = book.units[unitKey('en', a)]?.wrong ?? 0;
    const right = book.units[unitKey('en', b)]?.wrong ?? 0;
    return right - left;
  });
  for (const text of weakest.slice(0, SAY_BACK)) {
    screens.push({ kind: 'item', item: sayItem(level, text, false, `${level.id}-back-${text}`), index: screens.length, retry: false, untracked: true });
  }

  return { screens, judged };
}
