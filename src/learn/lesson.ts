/**
 * 出题：从一关的池子里抽出这一趟的题，并排出「教 → 练」的屏幕序列。
 *
 * 判定不在这里（在 judge/），状态也不在这里（在 progress.ts）——
 * 这一层只回答一个问题：现在该让他看见哪几个音节、以什么形式。
 */
import { displaySyllable } from './pinyin';
import { byBase, familyOf, type Level, type TeachCard } from './levels/pinyin';
import { arcFrame, pickTargets, retryOf, unitKey, type Book } from './progress';
import { planKinds } from './sequence';
import { rng } from './rng';
import annotateJson from './data/annotateWords.json';
import charsJson from './data/chars.json';
import pagesJson from './data/pages.json';
import { ANNOTATE_HINT } from './hints';

export { rng };

/** 一页词：词里的声调题从这里取（这些词的朗读音频本来就有） */
const PAGES = pagesJson as Record<string, { w: string; py?: string }[]>;
const CHAR_BY_CH = new Map((charsJson as { ch: string; speak: string; py: string }[]).map((row) => [row.ch, row]));

export type Item =
  | {
      /**
       * 词里的第几声：孤立三声在音源里是平的，放进词里才是真 214。
       * 所以三声只能这样考——问的是**词里圈出来的那个字**是第几声，四个调轮流问。
       */
      kind: 'tone-word';
      id: string;
      unit: string;
      /** 圈出来的那个字的音节（不带调），进度记在它身上 */
      base: string;
      /** 屏上摆的那个词 */
      word: string;
      /** 圈的是第几个字 */
      at: number;
      ch: string;
      /** 念的是整个词（已有音频） */
      speak: string;
      /** 正确声调 1–4 */
      answer: number;
    }
  | {
      kind: 'pick';
      id: string;
      unit: string;
      base: string;
      speak: string;
      options: string[];
      answer: string;
      /** 注音题：屏上要摆出来的那个词（别的选题题面只有声音） */
      stem?: string;
      /** 题面那句话的改写：注音关听的是词，不是音节 */
      hint?: string;
    }
  | {
      /**
       * 同一个音能写成哪些字：一个音节 → 一组字。
       *
       * 干扰字是**别的音**的字——同音字互相都对，摆在一起这道题就没有答案。
       */
      kind: 'char-sound';
      id: string;
      unit: string;
      /** 屏上摆的那个音（带调，yǔ） */
      sound: string;
      speak: string;
      options: string[];
      answer: string[];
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
      /** 反向位值：给十捆与根，选这个数 */
      kind: 'math-place-rev';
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
      /**
       * 听清：念一句，场上三条声音里点出跟它一模一样的那条。
       * 三条是手写的最小对立——差一个音就得听出来，不是差一个词就能排除。
       */
      kind: 'en-ear';
      id: string;
      unit: string;
      levelId: string;
      /** 题面：念的就是这一句 */
      speak: string;
      /** 题面的中文。只上屏、不出声——判定题的耳朵只留给英文 */
      speakZh: string;
      options: string[];
      answer: string;
      /** 每条近邻差在哪：答错只说这一句，不说答案 */
      why: Record<string, string>;
    }
  | {
      /** 听懂：小豆说完，点出这时候该接的那句。选项是这一关的三句，差别在场合不在声音 */
      kind: 'en-turn';
      id: string;
      unit: string;
      levelId: string;
      /** 小豆说的那一句（题面也是它） */
      ask: string;
      askZh: string;
      speak: string;
      options: string[];
      answer: string;
      /** 每句属于什么场合：答错只说「这时候不是在道别」 */
      when: Record<string, string>;
    }
  | {
      /**
       * 说：听小豆说一遍，跟着说。
       * 不录音、不回放、不验发音——这一屏不给花、不动进度，也不留任何关于他说得怎么样的记录。
       */
      kind: 'en-say';
      id: string;
      unit: string;
      levelId: string;
      /** 要他跟的那一句 */
      speak: string;
      /** 它是什么意思：这一屏先英文、后中文各一遍，他才接得住 */
      zh: string;
      /** 小豆先问的那一句：听懂要考的正是这一轮的先后，没在「说」里出现过就等于让他猜 */
      ask?: string;
      askZh?: string;
      /** 教（第一趟跟着说）还是收（练完再对比一次） */
      teach: boolean;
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
/**
 * 注音：听一个词，从四组拼音里选出它。
 *
 * 单元是「词」不是音节——这是拼音这一科唯一落到词上的一处。
 * 干扰项是手写的，每条只差一个音节的声母/韵母/调：机器算不出「孩子会混淆哪两组」，
 * 算得出的是「差几个音节」，而差两个的干扰项扫一眼就排除了。
 */
const ANNOTATE = annotateJson as { words: { w: string; py: string; wrong: string[] }[] };

/**
 * 听清它：四张牌同属一族，任意两张只差一个声母或一个韵母，调还是同一个调。
 *
 * 两张牌的题全靠抛硬币：一个听不出的孩子也有一半概率点对，隔天再蒙对一次就升「已稳」。
 * 牌加到四张，且全部互为最小对立对——多出来的牌不能变成可排除的东西，
 * 否则他只是换了一条不用耳朵的路。凑不出三个兄弟的音节只摆三张（池子已滤过）。
 */
function makeContrast(base: string, rand: () => number, id: string): PinyinItem {
  const tone = audibleTone(rand);
  const sibs = sample(familyOf(base), 3, rand);
  const cards = [base, ...sibs].map((b) => displaySyllable(`${b}${tone}`));
  return {
    kind: 'pick',
    id,
    unit: unitKey('syl', base),
    base,
    speak: `${base}${tone}`,
    options: sample(cards, cards.length, rand),
    answer: displaySyllable(`${base}${tone}`),
  };
}

function makeAnnotate(word: { w: string; py: string; wrong: string[] }, rand: () => number, id: string): PinyinItem {
  return {
    kind: 'pick',
    id,
    unit: unitKey('syl', word.w),
    base: word.w,
    speak: word.w,
    stem: word.w,
    hint: ANNOTATE_HINT,
    options: sample([word.py, ...word.wrong], 4, rand),
    answer: word.py,
  };
}

/**
 * 一个音 → 一组字。
 *
 * 字表里同一个读音（声母、韵母、调都一样）有 3 个以上字的音节才成组，
 * 少于 3 个摆不成一道多选。表是从字表现算的，不另存一份。
 */
const SOUNDS = (() => {
  const by = new Map<string, string[]>();
  for (const row of charsJson as { ch: string; py: string }[]) {
    const list = by.get(row.py);
    if (list) list.push(row.ch);
    else by.set(row.py, [row.ch]);
  }
  return [...by.entries()].filter(([, chars]) => chars.length >= 3);
})();

const SOUND_OF = new Map(SOUNDS.map(([py, chars]) => [py, chars]));

/** 别的音的字：干扰项从这些里面取，绝不能取到同音的 */
function makeSound(sound: string, rand: () => number, id: string): PinyinItem {
  const chars = SOUND_OF.get(sound)!;
  const answer = chars.slice(0, Math.min(4, chars.length));
  const taken = new Set(answer);
  const others = (charsJson as { ch: string; py: string }[])
    .filter((row) => row.py !== sound && !taken.has(row.ch))
    .map((row) => row.ch);
  const foils = sample([...new Set(others)], 6 - answer.length, rand);
  return {
    kind: 'char-sound',
    id,
    unit: unitKey('syl', sound),
    sound: displaySyllable(sound),
    speak: sound,
    options: sample([...answer, ...foils], answer.length + foils.length, rand),
    answer,
  };
}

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

type PinyinItem = Extract<Item, { kind: 'pick' | 'blend' | 'tone' | 'tone-word' | 'char-sound' }>;

/**
 * 词里的声调题：从一页词里找「能指到那个字、又能听到真调」的。
 *
 * 三声不能只靠一句「以后在词里学」撑着——它必须在题面上出现过，否则标调关的「已稳」
 * 里就有一块从来没被验过的东西。四个调轮流问，不是只问三声：一直问三声本身就是泄露。
 */
const TONE_WORDS = (() => {
  const by: Record<number, { word: string; at: number; ch: string; base: string }[]> = { 1: [], 2: [], 3: [], 4: [] };
  const seen = new Set<string>();
  for (const page of Object.values(PAGES)) {
    for (const row of page) {
      const chars = [...row.w];
      if (chars.length !== 2 || seen.has(row.w)) continue;
      seen.add(row.w);
      for (let at = 0; at < chars.length; at++) {
        const speak = CHAR_BY_CH.get(chars[at])?.speak ?? '';
        const tone = Number(speak.slice(-1));
        const base = speak.replace(/\d$/, '');
        if (!(tone >= 1 && tone <= 4) || !byBase.has(base)) continue;
        by[tone].push({ word: row.w, at, ch: chars[at], base });
        break;
      }
    }
  }
  return by;
})();

function makeToneWord(rand: () => number, id: string): PinyinItem | null {
  const tone = 1 + Math.floor(rand() * 4);
  const pool = TONE_WORDS[tone];
  if (!pool.length) return null;
  const pick = pool[Math.floor(rand() * pool.length)];
  return {
    kind: 'tone-word',
    id,
    unit: unitKey('syl', pick.base),
    base: pick.base,
    word: pick.word,
    at: pick.at,
    ch: pick.ch,
    speak: pick.word,
    answer: tone,
  };
}

function makeItem(level: Level, base: string, rand: () => number, id: string, seq = 0, want?: PinyinItem['kind']): PinyinItem {
  if (level.soundLevel) return makeSound(base, rand, id);
  if (level.contrast) return makeContrast(base, rand, id);
  // 注音关的单元是词：同一个入口按关卡分岔，题型与判定不变
  if (level.wordLevel) {
    const word = ANNOTATE.words.find((x) => x.w === base);
    if (word) return makeAnnotate(word, rand, id);
  }
  const kinds = level.kinds;
  // 按顺序轮换题型，不随机抽：随机会让「标调」关的前几题全是选形题，规则一次都没真用上
  const kind = want && kinds.includes(want) ? want : kinds[seq % kinds.length];
  if (kind === 'tone-word') return makeToneWord(rand, id) ?? makePick(level, base, rand, id);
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
    screens.push({ kind: 'item', item, index: screens.length, retry: false, untracked: untracked.has(item.unit.split(':')[1]) });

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
  // 同音字那一关没有「一个音节」这个字段：它的单元就是那个带调的音节
  const base = item.kind === 'char-sound' ? item.speak : item.base;
  return makeItem(level, base, rand, id, 0, otherKind(level, item.kind, rand));
}
