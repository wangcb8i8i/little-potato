import syllablesJson from '../data/syllables.json';
import annotateJson from '../data/annotateWords.json';
import charsJson from '../data/chars.json';
import letterStrokesJson from '../data/letterStrokes.json';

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

/**
 * 字母与调号的笔顺：四线格里一笔一笔跟着写。
 *
 * 拼音这一科也要写——课堂上读、写是两条腿。六个单韵母、二十三个声母、四个调号，
 * 数据由 tools 里的几何原语摊出来（圆、弧、直线），不是从字体轮廓描的：
 * 描红描的是笔顺，不是字形边缘。
 */
export const LETTER_STROKES = letterStrokesJson as unknown as Record<string, [number, number][][]>;

export const letterStrokesOf = (symbol: string): [number, number][][] | null => LETTER_STROKES[symbol] ?? null;

const ofPool = (...pools: Syllable['pool'][]) => SYLLABLES.filter((s) => pools.includes(s.pool)).map((s) => s.base);

/**
 * 只差一个特征的那些音节：平翘舌、n/l、前后鼻音。
 *
 * 拼音里真正难的就是这几对——不是「会不会拼」，是「听不听得出」。
 * 表是从音节数据现算的，不另存一份：声母换掉、韵母不动，或者韵母换掉、声母不动，
 * 各算一个特征。差两个特征的（bā 与 cī）不算——那不是听不清，是没学。
 */
const SM_NEAR = [['zh', 'z'], ['ch', 'c'], ['sh', 's'], ['n', 'l']];
const YM_NEAR = [['an', 'ang'], ['en', 'eng'], ['in', 'ing']];

export function contrastOf(base: string): string[] {
  const syl = byBase.get(base);
  if (!syl) return [];
  const out = new Set<string>();
  for (const [a, b] of SM_NEAR) {
    if (syl.sm === a && byBase.has(b + syl.ym)) out.add(b + syl.ym);
    if (syl.sm === b && byBase.has(a + syl.ym)) out.add(a + syl.ym);
  }
  for (const [a, b] of YM_NEAR) {
    if (syl.ym === a && byBase.has(syl.sm + b)) out.add(syl.sm + b);
    if (syl.ym === b && byBase.has(syl.sm + a)) out.add(syl.sm + a);
  }
  return [...out];
}

/**
 * 同族：与这个音只差一个特征的兄弟，拿来摆四张牌。
 *
 * 两张牌的题一个听不出的孩子也有一半概率点对，隔天再蒙对一次就把单元推成「已稳」。
 * 牌要多，但不能多到能靠排除——所以只收「同韵母异声母」与「同声母异韵母」两类：
 * 四个选项互相只差一块，排出一个就得多听一次。
 * 先拿真会混的那几组（平翘舌、n/l、前后鼻音），不够才扩到同一韵母的其它声母。
 */
export function familyOf(base: string): string[] {
  const syl = byBase.get(base);
  if (!syl) return [];
  const out: string[] = [];
  const push = (b: string) => {
    if (b !== base && byBase.has(b) && !out.includes(b)) out.push(b);
  };
  const pair = SM_NEAR.find((group) => group.includes(syl.sm));
  for (const sm of pair ?? []) push(sm + syl.ym);
  for (const [a, b] of YM_NEAR) {
    if (syl.ym === a) push(syl.sm + b);
    if (syl.ym === b) push(syl.sm + a);
  }
  if (out.length < 3) {
    for (const other of SYLLABLES) {
      if (out.length >= 3) break;
      if (other.ym === syl.ym) push(other.base);
    }
  }
  return out;
}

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
  if (!call) return null;
  // f、t 的呼读音 fo / te 在音节表里没有对应音节：退到一声，总比这一块静默强
  return byBase.get(call)?.tones[0] ?? `${call}1`;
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
   * 零基础听不懂句子没关系——他听的是「这团声音指的是这个短语」。
   */
  example?: string;
  /**
   * 算术卡才填：十格阵。凑十与退位讲的是「差几个到十」，那句话说出来孩子听不懂，
   * 得让他在屏上数。
   *
   * inside：格子里摆着的点；empty：格子里空着的那几格；
   * extra：格子外面另摆的点；spent：被划掉的那几个点。
   */
  frame?: { inside: number; empty?: number; extra?: number; spent?: number };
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
  kinds: readonly ('pick' | 'blend' | 'tone' | 'tone-word' | 'char-sound')[];
  /** 单元是词不是音节（注音关）：题面听的是一个词，选的是它的拼音 */
  wordLevel?: boolean;
  /** 选项只摆「最小对立对」（听清它那一关）：四张牌只差一个声母或一个韵母 */
  contrast?: boolean;
  /** 单元是「一个音一组字」（同音字那一关）：池子里的 id 是带调的音节（yu3） */
  soundLevel?: boolean;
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
      { parts: ['b', 'a'], display: ['bā'], speak: 'ba1', note: 'b 轻轻一带，接上 a，就是 bā。别把 b 读成「波」' },
      { parts: ['m', 'a'], display: ['mā'], speak: 'ma1', note: '声母在前，韵母在后' },
      { parts: ['d', 'i'], display: ['dī'], speak: 'di1', note: '换一块声母，音就变了' },
      { parts: ['p', 'a'], display: ['pā'], speak: 'pa1', note: 'p 的呼读音是 po' },
      { parts: ['t', 'a'], display: ['tā'], speak: 'ta1', note: 't 的呼读音是 te' },
      { parts: ['f', 'a'], display: ['fā'], speak: 'fa1', note: 'f 的呼读音是 fo' },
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
      // 三条规则各演一次：有 a 标 a（上面四张）、没 a 标 o 或 e（duō）、iu/ui 标后（liú）
      { parts: ['d', 'uo'], display: ['duō'], speak: 'duo1', note: '没有 a，就标在 o 上' },
      { parts: ['l', 'iu'], display: ['liú'], speak: 'liu2', note: 'iu 排在一起，调号标后面那个 u' },
    ],
    practice: 12,
    // 词里的声调是主型：孤立音节永远问不到三声，主型必须靠词撑着
    kinds: ['tone-word', 'tone', 'pick'],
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
    id: 'py-tochar',
    title: '一个音几个字',
    goal: 'yǔ 这个音，能写成雨，也能写成语、羽——一个音对着一组字',
    // 池子是「有 3 个以上同音字」的音节，表由字表现算（见 lesson.ts 的 SOUNDS）
    pool: (() => {
      const by = new Map<string, number>();
      for (const ch of (charsJson as { py: string }[])) by.set(ch.py, (by.get(ch.py) ?? 0) + 1);
      return [...by.entries()].filter(([, n]) => n >= 3).map(([py]) => py);
    })(),
    teach: [
      { parts: [], display: ['yǔ'], speak: 'yu3', note: '一个音能写成好几个字：yǔ 是雨，也是语、羽' },
      { parts: [], display: ['shí'], speak: 'shi2', note: '听到一个音，先在脑子里数它可能是哪几个字' },
    ],
    practice: 12,
    kinds: ['char-sound'],
    soundLevel: true,
  },
  {
    bank: 'pinyin',
    id: 'py-contrast',
    title: '听清它',
    goal: 'zhi 和 zi、an 和 ang、n 和 l——只差一点的两个音，要听得出不一样',
    // 池子是能凑出同族的音节：一个音至少要凑得齐三张牌，否则这一关的题又退回成抛硬币
    pool: SYLLABLES.filter((s) => familyOf(s.base).length >= 2).map((s) => s.base),
    teach: [
      { parts: [], display: ['zhī', 'zī'], outSep: '≠', speak: 'zhi1', note: 'zh 要翘舌，舌头卷起来；z 是平舌，舌尖顶住上牙' },
      { parts: [], display: ['nǎi', 'lǎi'], outSep: '≠', speak: 'nai3', note: 'n 从鼻子出来，l 从舌头两边出来' },
      { parts: [], display: ['bān', 'bāng'], outSep: '≠', speak: 'ban1', note: 'ang 收得更靠后，an 收在鼻子前面' },
    ],
    practice: 12,
    kinds: ['pick'],
    contrast: true,
  },
  {
    bank: 'pinyin',
    id: 'py-annotate',
    title: '注音',
    goal: '听到一个词，能选出它的拼音：rén kǒu 不是 rèn kǒu',
    pool: (annotateJson as { words: { w: string }[] }).words.map((x) => x.w),
    // 教的是「一个词有两个音节、每个音节各带一个调」——这是注音与听音选音节的全部差别
    teach: [
      { parts: ['rén', 'kǒu'], display: ['rén kǒu'], speak: '人口', note: '一个词两个音节，每个音节都带着自己的调' },
      { parts: ['píng', 'guǒ'], display: ['píng guǒ'], speak: '苹果', note: '声母一样、韵母不一样，拼音就换了一个' },
    ],
    practice: 12,
    kinds: ['pick'],
    wordLevel: true,
  },
];
