export type CharEntry = { ch: string; py: string; speak: string; lesson: string };
export type Group = { id: string; lesson: string; chars: string[] };
/** 内容文件里存的音节：拼读过程串 + 朗读串（数字调） */
export type RawSyllable = { show: string; speak: string };
/** 运行时的音节：过程串、带调规范写法、朗读串 */
export type Syllable = { parts: string; display: string; speak: string };
export type Station = { id: string; title: string; symbols: string[]; syllables: Syllable[] };
export type RawStation = Omit<Station, 'syllables'> & { syllables: RawSyllable[] };
export type Problem = {
  op: '+' | '-';
  a: number;
  b: number;
  answer: number;
  text?: string;
  step?: { ask: string; answer: number; then: string };
};
export type MathNode = { id: string; title: string; problems: Problem[] };
export type Phase = { id: string; start: number; end: number };
export type PyPlan =
  | { kind: 'station'; newStation: string | null; reviewStation: string | null }
  | { kind: 'mixed'; tier: 'two' | 'triple' | 'word' };
export type SessionRow = {
  n: number;
  week: number;
  newGroups: string[];
  reviews: string[];
  py: PyPlan;
};

export type ContentData = {
  chars: CharEntry[];
  groups: Group[];
  stations: Station[];
  arithmetic: { nodes: MathNode[]; phases: Phase[] };
  schedule: SessionRow[];
};

export type RawContentData = Omit<ContentData, 'stations'> & { stations: RawStation[] };

export type Block = 'math' | 'pinyin' | 'char';

/** 每站现在是第几遍：同一个站重做时换一批题面，知识点仍由 sessionAt(n) 定 */
export type Attempts = Record<Block, number>;

export type Question =
  | {
      kind: 'char-teach';
      id: string;
      block: 'char';
      char: string;
      speak: string;
      paths?: string[];
    }
  | {
      kind: 'char-sound';
      id: string;
      block: 'char';
      char: string;
      speak: string;
      options: string[];
      answer: number;
    }
  | {
      kind: 'char-icon';
      id: string;
      block: 'char';
      char: string;
      options: { ch: string; paths: string[] }[];
      answer: number;
    }
  | { kind: 'py-form'; id: string; block: 'pinyin'; speak: string; options: string[]; answer: number }
  | { kind: 'py-pick'; id: string; block: 'pinyin'; speak: string; options: string[]; answer: number }
  | { kind: 'py-tone'; id: string; block: 'pinyin'; speak: string; options: string[]; answer: number }
  | {
      kind: 'py-teach';
      id: string;
      block: 'pinyin';
      parts: string;
      display: string;
      speak: string;
    }
  | {
      kind: 'math';
      id: string;
      block: 'math';
      a: number;
      op: '+' | '-';
      b: number;
      text?: string;
      options: number[];
      answer: number;
    };

/** 一个字过手过几次、认准过几回、错过几回；last 是最近一次出现的那天 */
export type CharTally = { seen: number; hit: number; miss: number; last: string };

export type SessionStats = {
  correct: number;
  wrong: number;
  seconds: number;
  /** 中途退出未做完 */
  partial?: boolean;
  /** 做到第几题（含认一认），用于判断「答过 ≥N 题」 */
  answered?: number;
  /** 本次点亮的新字，顺序即认一认的顺序；完成页直接接着展示 */
  collected?: string[];
  /** 本次每个字的结果，落库后并进 memory */
  tally?: Record<string, CharTally>;
  /** 本次要判对错的题总数：结束页按它排花位，花才不会在换页时挪位置 */
  total?: number;
};

/** 阶段验收的一道题：家长念/出示，孩子口头作答，家长勾结果 */
export type CheckItem = {
  id: string;
  kind: 'char' | 'syllable' | 'math';
  /** 给家长看的题面 */
  prompt: string;
  /** 副标题：告诉家长这道题在测什么、怎么问 */
  hint: string;
};

export type CheckRecord = {
  node: number;
  date: string;
  passed: number;
  total: number;
  missed: string[];
};
