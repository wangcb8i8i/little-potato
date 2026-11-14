import syllablesJson from '../data/syllables.json';

export type Syllable = {
  base: string;
  sm: string;
  ym: string;
  pool: 'single' | 'compound' | 'nasal' | 'triple';
  tones: [string, string, string, string];
  display: [string, string, string, string];
};

export const SYLLABLES: Syllable[] = syllablesJson as Syllable[];
export const byBase = new Map(SYLLABLES.map((s) => [s.base, s]));

const ofPool = (...pools: Syllable['pool'][]) => SYLLABLES.filter((s) => pools.includes(s.pool)).map((s) => s.base);

/**
 * 声母的呼读音。
 *
 * 引擎合成不了辅音本音：直接喂「b」得到的是字母名/怪音，示范卡上的声母只能念它的
 * 呼读音节（bo）。于是拼读示范必然是「bo + a → ba」，不是音素级拼接。
 * 韵母与汉字不走这张表——它们自己有读音。
 */
const CALL: Record<string, string> = {
  b: 'bo', p: 'po', m: 'mo', f: 'fo', d: 'de', t: 'te', n: 'ne', l: 'le',
  g: 'ge', k: 'ke', h: 'he', j: 'ji', q: 'qi', x: 'xi',
  zh: 'zhi', ch: 'chi', sh: 'shi', r: 'ri', z: 'zi', c: 'ci', s: 'si', y: 'yi', w: 'wu',
};

/** 示范卡上这一块能不能念：能念就给出朗读串，念不出来返回 null（那就不出声，不硬凑） */
export function speakOfPart(part: string): string | null {
  const direct = byBase.get(part.replace(/ü/g, 'v'));
  if (direct) return direct.tones[0];
  const call = CALL[part];
  return call ? (byBase.get(call)?.tones[0] ?? null) : null;
}

export type TeachCard = {
  /** 要推到一起的块：['b','a'] */
  parts: string[];
  /** 块之间的符号；缺省是「撞到一起」的加号，减法卡必须显式写减号 */
  sep?: string;
  /** 箭头右边，也是块；拆数卡反过来摆：['35'] → ['30','5'] */
  display: string[];
  /** 右边块之间的符号，缺省跟 sep 走 */
  outSep?: string;
  speak: string;
  /** 一句话讲这一张在教什么，给家长看，不念给孩子 */
  note: string;
  /**
   * 识字卡才填：这个字的两个词，每个词后跟着一句它站得进去的话。
   * 卡上只摆一个字时，孩子看到的只有字形——音、用法、它指的是什么，都得从别处补。
   * 例句只念不上屏：字体子集只覆盖字表，表外的字上屏是空白。
   */
  py?: string;
  words?: { text: string; py?: string; speak: string; said: string }[];
  /**
   * 英语卡才填：一句带这个短语的英文。
   *
   * 零基础听不懂句子没关系——他听的是「这团声音指的是这张图」。
   * 不配中文：屏幕一旦变成中英混排，这一科到底在教哪个语言就不存在了。
   */
  example?: string;
  /**
   * 算术卡才填：同一道题的两条路。
   *
   * 算式只上屏不上音——「十三减三等于十」这种句子拼不出来（见 sayBeat 的那一条），
   * 上音的是每条路的名字与口诀。
   */
  ways?: { name: string; say: string; steps: string[] }[];
};

export type Level = {
  bank: 'pinyin';
  id: string;
  title: string;
  /** 一句话目标，家长看 */
  goal: string;
  /** 计入「这关完成」的单元 */
  pool: readonly string[];
  /** 抽题范围，默认同 pool */
  draw?: readonly string[];
  teach: TeachCard[];
  /** 判分题量 */
  practice: number;
  /** 允许出的题型；回炉时会换另一种 */
  kinds: readonly ('pick' | 'blend' | 'tone')[];
  /** 这一关还没做（缺内容）时给出原因，目录上照常显示 */
  blocked?: string;
};

/** 标调关的代表音节：走遍 a>o>e 与 iu/ui 标后这两条规则 */
const TONE_POOL = ['ma', 'mo', 'me', 'mi', 'mu', 'lü', 'hao', 'xie', 'liu', 'gui', 'dui', 'xue'].filter((b) => byBase.has(b));

export const PINYIN_LEVELS: Level[] = [
  {
    bank: 'pinyin',
    id: 'py-blend',
    title: '拼读起步',
    goal: '听到一个音，能把声母和韵母推到一起',
    pool: ofPool('single'),
    teach: [
      { parts: ['b', 'a'], display: ['ba'], speak: 'ba1', note: '两块一撞，就成了一个音' },
      { parts: ['m', 'a'], display: ['ma'], speak: 'ma1', note: '声母在前，韵母在后' },
      { parts: ['d', 'i'], display: ['di'], speak: 'di1', note: '换一块声母，音就变了' },
    ],
    practice: 12,
    kinds: ['blend', 'pick'],
  },
  {
    bank: 'pinyin',
    id: 'py-tone',
    title: '标调',
    goal: '知道调号标在哪个字母上：有 a 标 a，没 a 标 o 或 e，iu/ui 标后一个',
    pool: TONE_POOL,
    draw: ofPool('single', 'compound'),
    teach: [
      { parts: ['m', 'a'], display: ['mā'], speak: 'ma1', note: '一声平，标在 a 上' },
      { parts: ['m', 'a'], display: ['má'], speak: 'ma2', note: '二声往上走' },
      { parts: ['m', 'a'], display: ['mǎ'], speak: 'ma3', note: '三声拐个弯' },
      { parts: ['m', 'a'], display: ['mà'], speak: 'ma4', note: '四声往下砸' },
    ],
    practice: 12,
    kinds: ['tone', 'pick'],
  },
  {
    bank: 'pinyin',
    id: 'py-final',
    title: '复韵母',
    goal: '两个元音连起来也能拼：ai ei ui ao ou iu',
    pool: ofPool('compound'),
    teach: [
      { parts: ['h', 'ai'], display: ['hai'], speak: 'hai3', note: 'a 和 i 连起来，一口气滑过去' },
      { parts: ['m', 'ei'], display: ['mei'], speak: 'mei3', note: '韵母是两个字母，也是两块' },
      { parts: ['l', 'iu'], display: ['liu'], speak: 'liu4', note: 'iu 其实是 iou，写的时候省一个 o' },
    ],
    practice: 12,
    kinds: ['blend', 'pick'],
  },
  {
    bank: 'pinyin',
    id: 'py-nasal',
    title: '鼻韵母',
    goal: '收尾带鼻音的音节：an en in un ün ang eng ing ong',
    pool: ofPool('nasal'),
    teach: [
      { parts: ['b', 'an'], display: ['ban'], speak: 'ban1', note: 'an 收在鼻子里' },
      { parts: ['zh', 'ang'], display: ['zhang'], speak: 'zhang1', note: 'ang 比 an 更靠后' },
      { parts: ['q', 'ing'], display: ['qing'], speak: 'qing1', note: 'ing 是 i 加 ng' },
    ],
    practice: 12,
    kinds: ['blend', 'pick'],
  },
  {
    bank: 'pinyin',
    id: 'py-triple',
    title: '三拼',
    goal: '声母 + 介音 + 韵母，三块相撞：j+i+a → jia',
    pool: ofPool('triple'),
    teach: [
      { parts: ['j', 'i', 'a'], display: ['jia'], speak: 'jia1', note: '中间那块叫介音，轻一点、快一点' },
      { parts: ['g', 'u', 'o'], display: ['guo'], speak: 'guo2', note: 'u 是介音，滑到 o' },
      { parts: ['x', 'i', 'ao'], display: ['xiao'], speak: 'xiao3', note: '三块里最后一块可以很长' },
    ],
    practice: 12,
    kinds: ['blend', 'pick'],
  },
  {
    bank: 'pinyin',
    id: 'py-annotate',
    title: '注音',
    goal: '给一个词标上音：苹果 → píng guǒ',
    pool: [],
    teach: [],
    practice: 12,
    kinds: ['pick'],
    blocked: '缺词表：注音要有真实的词（每字 2–3 个），这份表还没做（台账 §6 #4）',
  },
];
