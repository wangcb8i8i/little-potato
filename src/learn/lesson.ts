/**
 * 出题：从一关的池子里抽出这一趟的题，并排出「教 → 练」的屏幕序列。
 *
 * 判定不在这里（在 judge/），状态也不在这里（在 progress.ts）——
 * 这一层只回答一个问题：现在该让他看见哪几个音节、以什么形式。
 */
import { displaySyllable } from './pinyin';
import { byBase, type Level, type TeachCard } from './levels/pinyin';
import type { EnPhrase } from './enAttrs';
import { arcFrame, pickTargets, retryOf, unitKey, type Book } from './progress';
import { planKinds } from './sequence';
import { rng } from './rng';

export { rng };

export type Item =
  | {
      kind: 'pick';
      id: string;
      unit: string;
      base: string;
      speak: string;
      options: string[];
      answer: string;
    }
  | {
      kind: 'blend';
      id: string;
      unit: string;
      base: string;
      speak: string;
      smPool: string[];
      ymPool: string[];
      answer: string;
      answerSm: string;
      answerYm: string;
    }
  | {
      kind: 'tone';
      id: string;
      unit: string;
      base: string;
      speak: string;
      letters: string[];
      answer: { at: number; tone: number };
    }
  | {
      kind: 'char-find';
      id: string;
      unit: string;
      ch: string;
      speak: string;
      options: string[];
      answer: string;
    }
  /**
   * 闪现回忆：字先亮一下再撑掉，然后从场上找它。
   * 和「听音找字」考的不是同一件事——那个是耳朵记住音、眼睛在场上找；
   * 这个要先把**形**记住。所以它的题面不念这个字的音，念了就是另一道找字题。
   */
  | {
      kind: 'char-flash';
      id: string;
      unit: string;
      ch: string;
      speak: string;
      options: string[];
      answer: string;
    }
  /**
   * 形近字：问法就是「听音找字」，换的是手上那副牌——干扰项强制取自形近组。
   * 在屏上它不靠新动作立住，靠「光看字形分不出来」这一件事。
   */
  | {
      kind: 'char-near';
      id: string;
      unit: string;
      ch: string;
      speak: string;
      options: string[];
      answer: string;
    }
  | {
      kind: 'char-compose';
      id: string;
      unit: string;
      ch: string;
      parts: string[];
      speak: string;
      options: string[];
      answer: string;
    }
  | {
      kind: 'math-fill';
      id: string;
      unit: string;
      a: number;
      op: '+' | '-';
      b: number;
      answer: number;
      options: number[];
    }
  | {
      kind: 'math-steps';
      id: string;
      unit: string;
      a: number;
      op: '+' | '-';
      b: number;
      steps: [number, number];
      options: number[];
    }
  | {
      kind: 'math-pair';
      id: string;
      unit: string;
      a: number;
      op: '+' | '-';
      b: number;
      /** 凑成整十那个空：还差几 / 先减掉几 */
      answer: number;
      /** 凑到哪个整十数上 */
      target: number;
      options: number[];
    }
  | {
      kind: 'math-model';
      id: string;
      unit: string;
      text: string;
      op: '+' | '-';
      a: number;
      b: number;
      answer: number;
      options: number[];
    }
  | {
      kind: 'math-place';
      id: string;
      unit: string;
      value: number;
      tens: number;
      ones: number;
      options: number[];
    }
  | {
      kind: 'char-build';
      id: string;
      unit: string;
      /** 要拼出来的词的两个字，按顺序；进度两个字一起记 */
      chars: [string, string];
      speak: string;
      blocks: string[];
      answer: string;
    }
  | {
      kind: 'char-family';
      id: string;
      unit: string;
      radical: string;
      radicalName: string | null;
      speak: string;
      options: string[];
      answer: string[];
    }
  | {
      kind: 'en-pick' | 'en-find';
      id: string;
      unit: string;
      /** 正确的那一句：念的就是它 */
      speak: string;
      levelId: string;
      /** 场上的图。选项是四块拼出来的，不是一句话一张画 */
      options: EnPhrase[];
      /** 正确那张图的短语文本 */
      answer: string;
    };

export type Screen =
  | { kind: 'teach'; card: TeachCard; index: number }
  /** untracked：热手与收束的题。摆了花但不动进度——它不是测量，不能推进到期日 */
  | { kind: 'item'; item: Item; index: number; retry: boolean; untracked?: boolean };

function sample<T>(items: readonly T[], k: number, rand: () => number): T[] {
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.max(0, k));
}

/** 一次课里同一个音节不重复出现：重复等于白占一格 */
function distinctBases(draw: readonly string[], avoid: string, rand: () => number, k: number): string[] {
  const others = draw.filter((b) => b !== avoid);
  return sample(others, k, rand);
}

/** 带调写法里，调号落在第几个字母上：与不带调写法逐字比，不同的那个就是 */
export function markedLetter(base: string, tone: number): number {
  const plain = [...base.replace(/v/g, 'ü')];
  const toned = [...displaySyllable(`${base}${tone}`)];
  const at = plain.findIndex((ch, i) => toned[i] !== ch);
  return at < 0 ? 0 : at;
}

function drawOf(level: Level): readonly string[] {
  return level.draw ?? level.pool;
}

/**
 * 出题用的声调：一、二、四声。
 *
 * 合成出来的**孤立**三声只有一个两半音的浅坑，与一声同为平调——实测凹陷 1.7（mǎ）、
 * 1.8（kǒu）、0.7（nǐ），而放进词里是 6–7 半音（人口 / 一口）。换语速、标点、借载句都不改变。
 * 所以「听出这是第几声」这类题不出三声：音源本身支撑不了这个判断，考它是不公平的。
 * 三声靠词来学（拼词、读一页读的都是词）。
 */
const AUDIBLE_TONES = [1, 2, 4] as const;
const audibleTone = (rand: () => number) => AUDIBLE_TONES[Math.floor(rand() * AUDIBLE_TONES.length)];

function makePick(level: Level, base: string, rand: () => number, id: string): PinyinItem {
  const syl = byBase.get(base)!;
  const tone = audibleTone(rand);
  const right = displaySyllable(`${base}${tone}`);
  const draw = distinctBases(drawOf(level), base, rand, 12);
  // 抽题范围只有一两个音节时（一天的复习就可能这样），干扰项从整张表里补：
  // 选项只剩一个的话，他点一下就过，这道题等于不存在
  if (draw.length < 4) {
    draw.push(...sample([...byBase.keys()].filter((b) => b !== base && !draw.includes(b)), 8 - draw.length, rand));
  }
  const near = [...new Set(
    draw.map((b) => {
      const other = byBase.get(b)!;
      return displaySyllable(other.tones[Math.floor(rand() * 4)]);
    }),
  )].filter((text) => text !== right);
  // 先挑够干扰项，再洗牌：直接把正确答案扔进池子里做 sample，会把它洗掉
  const options = sample([right, ...sample(near, 5, rand)], 6, rand);
  return {
    kind: 'pick',
    id,
    unit: unitKey('syl', base),
    base,
    speak: syl.tones[tone - 1],
    options,
    answer: right,
  };
}

function makeBlend(level: Level, base: string, rand: () => number, id: string): PinyinItem {
  const syl = byBase.get(base)!;
  const others = distinctBases(drawOf(level), base, rand, 6).map((b) => byBase.get(b)!);
  // 正确答案块永远在选项里：先挑干扰，再把答案放进去。
  // 直接把答案混进池子一起抽样，会抽出「答案不在选项里」的废题。
  const smPool = [syl.sm, ...sample([...new Set(others.map((o) => o.sm))].filter((v) => v && v !== syl.sm), 3, rand)];
  const ymPool = [syl.ym, ...sample([...new Set(others.map((o) => o.ym))].filter((v) => v !== syl.ym), 3, rand)];
  return {
    kind: 'blend',
    id,
    unit: unitKey('syl', base),
    base,
    // 拼读题不带调：听的是一个平的音，考的是「哪两块撞在一起」
    speak: syl.tones[0],
    smPool: sample(smPool, smPool.length, rand).sort(),
    ymPool: sample(ymPool, ymPool.length, rand).sort(),
    answer: base,
    answerSm: syl.sm,
    answerYm: syl.ym,
  };
}

function makeTone(base: string, rand: () => number, id: string): PinyinItem {
  const syl = byBase.get(base)!;
  const tone = audibleTone(rand);
  return {
    kind: 'tone',
    id,
    unit: unitKey('syl', base),
    base,
    speak: syl.tones[tone - 1],
    letters: [...base.replace(/v/g, 'ü')],
    answer: { at: markedLetter(base, tone), tone },
  };
}

type PinyinItem = Extract<Item, { kind: 'pick' | 'blend' | 'tone' }>;

function makeItem(level: Level, base: string, rand: () => number, id: string, seq = 0, want?: PinyinItem['kind']): PinyinItem {
  const kinds = level.kinds;
  // 按顺序轮换题型，不随机抽：随机会让「标调」关的前几题全是选形题，规则一次都没真用上
  const kind = want && kinds.includes(want) ? want : kinds[seq % kinds.length];
  if (kind === 'tone') return makeTone(base, rand, id);
  if (kind === 'blend') return makeBlend(level, base, rand, id);
  return makePick(level, base, rand, id);
}

/** 回炉必须换形制：同一种题再来一次，练的是手熟，不是知识 */
function otherKind(level: Level, used: PinyinItem['kind'], rand: () => number): PinyinItem['kind'] | undefined {
  const rest = level.kinds.filter((k) => k !== used);
  return rest.length ? rest[Math.floor(rand() * rest.length)] : undefined;
}

export type Plan = {
  screens: Screen[];
  /** 这次要判分的题数，用来排花位 */
  judged: number;
};

/**
 * 排一趟课：教（每张卡一遍）→ 练（due 优先、新内容其次）。
 * 标调这种「规则关」的池子只记 12 个代表音节，但抽题范围是全部同类音节——
 * 所以先把这个池里的单元排进来，再从抽题范围补。
 */
export function planLesson(level: Level, book: Book, today: string, seed: number, first = true): Plan {
  const rand = rng(seed);
  const retryAll = retryOf(book, drawOf(level), 'syl');
  // 首尾从已稳的单元里取：开头有一次能做的，结尾落在做对上（待回炉那趟不放热手）
  const frame =
    level.practice >= 4
      ? arcFrame(book, level.pool, today, 'syl', retryAll.length === 0, rand)
      : { head: [], tail: [] };
  // 首尾先占位，剩下的名额才给回炉与新内容：过长的回炉清单不能把一关撑破
  const warm = [...frame.head, ...frame.tail];
  const retry = retryAll.slice(0, Math.max(0, level.practice - warm.length));
  const room = Math.max(0, level.practice - retry.length - warm.length);
  const skip = new Set([...retry, ...warm]);
  const poolFirst = pickTargets(book, level.pool, today, room, skip, 'syl', rand);
  const taken = new Set([...skip, ...poolFirst]);
  const rest = pickTargets(book, drawOf(level), today, room - poolFirst.length, taken, 'syl', rand);
  const targets = [...frame.head, ...retry, ...poolFirst, ...rest, ...frame.tail];
  const untracked = new Set(warm);

  const screens: Screen[] = first ? level.teach.map((card, i) => ({ kind: 'teach', card, index: i })) : [];
  // 题型不等距交替：ABAB 虽然不连坐，但看两题就知道第三题是什么
  const kinds = planKinds(
    level.kinds[0],
    targets.length,
    level.kinds.slice(1).map((kind) => ({ kind, budget: Infinity })),
    seed,
  );
  const items = targets.map((base, i) => makeItem(level, base, rand, `${level.id}-${i}`, i, kinds[i] as PinyinItem['kind']));
  for (const item of items)
    screens.push({ kind: 'item', item, index: screens.length, retry: false, untracked: untracked.has(item.base) });

  return { screens, judged: items.length };
}

/**
 * 课内回炉那一屏。
 *
 * 不记账是刻意的：它只在第二击之后排（第一击不排），那一刻答案已经重念并演过一遍，
 * 点对考的是短期记忆。记了就会走 recordResult 的同日分支，把该单元从 book.retry 里洗掉，
 * 明天不再问。隔天在别处答对，才是「还认得出」的证据。
 */
export function retryScreen(item: Item, index = 0): Screen {
  return { kind: 'item', item, index, retry: true, untracked: true };
}

/** 回炉题：同一个音节，换一种形制 */
export function retryFor(level: Level, item: PinyinItem, rand: () => number, id: string): PinyinItem {
  return makeItem(level, item.base, rand, id, 0, otherKind(level, item.kind, rand));
}
