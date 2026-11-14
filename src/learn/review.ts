/**
 * 复习课：把今天到期的单元从各关捞出来，凑成一趟短课。
 *
 * 关是「内容分组」，到期清单是「时间维度」，两者不重合。
 * 产品原先只有前者，所以 1/3/10 天的排程永远等不到执行的一天。
 *
 * 复习比正课短：它是热手，不是第二堂课。
 */
import { CHAR_LEVELS, type CharLevel } from './charLesson';
import { PINYIN_LEVELS, type Level } from './levels/pinyin';
import { MATH_LEVELS, unitsOf, type MathLevel } from './mathLesson';
import { EN_LEVELS, type EnLevel } from './enLesson';
import { dueUnitsOf, type Book } from './progress';

export type ReviewBank = 'char' | 'pinyin' | 'math' | 'en';
export type ReviewLevel = CharLevel | Level | MathLevel | EnLevel;

export const MAX_REVIEW = 8;

const KIND = { char: 'char', pinyin: 'syl', math: 'math', en: 'en' } as const;

const REVIEW_PREFIX = 'review-';

/** 复习课不是一关：不记进关的访问，也不该出现在目录的进度里 */
export const isReviewId = (id: string) => id.startsWith(REVIEW_PREFIX);

/** 三科各自「学过的单元」全集：复习的干扰项只能从见过的东西里出 */
const seenOf = (book: Book, kind: string): string[] =>
  Object.keys(book.units)
    .filter((key) => key.startsWith(`${kind}:`))
    .map((key) => key.slice(kind.length + 1));

/** 内容改过之后，旧存档里可能留着已经不存在的单元：出不了题，直接不认 */
const knownPools = {
  char: new Set(CHAR_LEVELS.flatMap((level) => level.chars)),
  pinyin: new Set(PINYIN_LEVELS.flatMap((level) => [...level.pool])),
  math: new Set(MATH_LEVELS.flatMap((level) => unitsOf(level))),
  en: new Set(EN_LEVELS.flatMap((level) => level.phrases.map((phrase) => phrase.text))),
};

export function dueTargets(bank: ReviewBank, book: Book, today: string, limit = MAX_REVIEW): string[] {
  const known = knownPools[bank];
  return dueUnitsOf(book, KIND[bank], today)
    .filter((id) => known.has(id))
    .slice(0, limit);
}

/**
 * 这一科今天该复习成什么样；没事可复习就返回 null。
 *
 * 拼音只出选形题：复习是「还认不认得」，不是「还能不能拼」。
 * 干扰项从见过全部音节里取，不是从到期的那几个里取——一手之数凑不出选项。
 */
export function reviewLevel(bank: ReviewBank, book: Book, today: string): ReviewLevel | null {
  const due = dueTargets(bank, book, today);
  if (!due.length) return null;

  if (bank === 'char') {
    return {
      bank: 'char',
      id: `${REVIEW_PREFIX}char`,
      title: '复习',
      goal: '把今天该复习的字再过一遍',
      chars: due,
      practice: due.length,
    };
  }
  if (bank === 'pinyin') {
    const seen = seenOf(book, 'syl');
    return {
      bank: 'pinyin',
      id: `${REVIEW_PREFIX}pinyin`,
      title: '复习',
      goal: '把今天该复习的音节再过一遍',
      pool: due,
      draw: seen.length > due.length ? seen : due,
      teach: [],
      practice: due.length,
      kinds: ['pick'],
    };
  }
  if (bank === 'en') {
    // 要考的句子跨关收集（到期清单本来就是跨关的），
    // 但干扰项只能从"他见过的那些句子"里取——池子取自全科，考的是到期这一批
    // 按句子去重：a ball / a car / a bear 在关一关二都有，flatMap 出来是重复的两份。
    // 池子里有重复，场上就会出现两张一模一样的图——那道题有两个正确答案
    const every = [...new Map(EN_LEVELS.flatMap((item) => item.phrases).map((p) => [p.text, p])).values()];
    const wanted = due.filter((text) => every.some((phrase) => phrase.text === text));
    const seen = new Set(seenOf(book, 'en'));
    const phrases = wanted.map((text) => every.find((phrase) => phrase.text === text)!);
    const draw = every.filter((phrase) => seen.has(phrase.text));
    return {
      bank: 'en',
      id: `${REVIEW_PREFIX}en`,
      title: '复习',
      goal: '把今天该复习的几句再过一遍',
      practice: Math.max(phrases.length, 4),
      phrases,
      draw: draw.length >= 4 ? draw : every,
      // 复习课不教：教卡在关卡数据里，这一趟是合成出来的，没有可教的三句
      teach: [],
    };
  }
  return {
    bank: 'math',
    id: `${REVIEW_PREFIX}math`,
    title: '复习',
    goal: '把今天该复习的题再过一遍',
    category: 'review',
    practice: due.length,
    kinds: ['fill'],
  };
}
