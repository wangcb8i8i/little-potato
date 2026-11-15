// 每一关的词：由已经见过的字组成的词。
//
// 两个用途，一份数据：收尾「读一页」取前三个；做题时从这里取「可拼的词」。
//
// 判据只有一条：词的每个字都在『这一关及更早的关』里出现过。
// 「读得出来」= 每个字都见过；把没见过的字塞进一页，这一页就不是读，是猜。
//
// 同页的词尽量共享一个字：小土豆读错时换掉的是其中一块，孩子听得出差在哪。
// 换成一个毫不相干的词，判断就退化成「是不是这个词」。
//
// 生成与自检共用这一份：两边各写一套，就会一边改了另一边不知道。
import fs from 'node:fs';

const read = (p) => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'));

const charLevels = read('src/learn/data/charLevels.json');
const chars = read('src/learn/data/chars.json');
const wordsJson = read('src/learn/data/words.json');
const annotateWords = read('src/learn/data/annotateWords.json').words;
const syllables = read('src/learn/data/syllables.json');

const BY_CH = new Map(chars.map((c) => [c.ch, c]));
const WORDS_OF = new Map(wordsJson.map((x) => [x.ch, x.words]));

/** 拼音关的可选音节池。与 levels/pinyin.ts 的 ofPool(...) 同源 */
export const PY_LEVEL_POOLS = [
  { id: 'py-blend', pools: ['single'] },
  { id: 'py-tone', pools: ['single', 'compound'] },
  { id: 'py-final', pools: ['compound'] },
  { id: 'py-nasal', pools: ['nasal'] },
  { id: 'py-triple', pools: ['triple'] },
  // 注音关的单元是词，不是音节：它的一页就是注音表里挑三个词
  { id: 'py-annotate', words: true },
  // 听清它那一关跨四个池子：只差一个特征的两个音，可能一前一后落在不同池里
  { id: 'py-contrast', pools: ['single', 'compound', 'nasal', 'triple'] },
  // 一个音几个字那一关：一页还是三个词，读的是词，不是那一关的题型
  { id: 'py-tochar', pools: ['single', 'compound', 'nasal', 'triple'] },
];

// 词表是高频词表切出来的，混进了历史名、专名、拟声叠词：给孩子读的词要剔掉。
// 一页词是孩子要自己读出来的，判据是「读得出、知道指什么」——
// 不成词的碎片、粗俗词、文言与公文用词、抽象概念，都不满足这一条。
const WORD_STOP = new Set([
  '口禾', '后赵', '月氏', '人氏', '森工', '弓身', '呀呀', '中叶', '一斗', '词条', '笔架', '中共', '皮子',
  // 不成词：切词切出来的两截，单独拎出来什么也不指
  '一灯', '上爬', '不什', '一瓢', '水瓢', '千尺', '千张', '千步', '土燕', '洞燕', '坐呀', '忘啦', '敢躺',
  '直躺', '无皂', '皂白', '响杨', '意杨', '石首', '治所', '信叔', '工蚁', '定睛', '夹带', '夹道', '地处',
  '盆地', '电荷', '鞭毛', '鼻息', '萍踪', '虹影', '虹彩', '森严', '炼就', '思潮', '水雷', '地雷', '阵地',
  '阵法', '降水', '霜冻', '静电', '阳性', '阴性', '参数', '定义', '成本', '成果', '效益', '性质', '情况',
  '条件', '前提', '立场', '观念', '观点', '对象', '意义', '思想', '作为', '京师', '京官', '迁都', '迁居',
  '该校', '该书', '桥下', '桥面', '正桥', '天井', '天呀', '蛛虫', '鱼翅', '鱼种', '鱼尾', '鱼池', '鱼肚',
  '牙口', '回吐', '咬定', '善行', '善人', '首座', '首座', '夹带', '情捘', '水信',
  // 粗俗与不该给孩子的
  '狗日', '走狗', '狗肉', '鹿肉', '蛙人', '肉体', '肉鸡', '玉女', '新娘', '娘子', '娘娘', '妹子', '娃子',
  '奶子', '傻子', '傻瓜', '傻笑', '打死', '害死', '吓跑', '鬼子', '鬼脸', '老鸦', '黑鸦', '洒家',
  // 文言、公文、现代成人话题
  '册立', '首座', '首次', '首席', '首都', '首领', '亲王', '贵人', '知青', '进士', '古人', '古迹', '高校',
  '校长', '排长', '船长', '乡长', '长官', '蓝本', '课本', '课目', '诗文', '诗词', '诗歌', '诗人', '讲习',
  '讲学', '讲座', '请教', '诉说', '态度', '外挂', '网址', '网吧', '网友', '网站', '美元', '甘地', '少林',
  '公孙', '王家', '姓李', '元朝', '明朝', '清朝', '明清', '西周', '干爸', '干吗', '好嘛',
  // 拟声词与叠词（除了家人称呼）
  '咕咕', '咕咚', '咚咚', '呼啦', '丁当', '咆咆', '拍抽', '胖胖', '掰掰', '闪闪', '飘飘', '短短', '微微',
  '刚刚', '轻轻', '细细', '尝尝', '咬咬', '泡泡', '抱抱', '呢子', '毛呢', '花呢',
  // 虚词与抽象词：没有「指什么」可指
  '也许', '也好', '却说', '还有', '还是', '还要', '就是', '就让', '所以', '所有', '因为', '可以', '可能',
  '可是', '这样', '那样', '这些', '那些', '这个', '那个', '哪儿', '哪里', '哪些', '这里', '那里', '怎么',
  '怎样', '什么', '谁家', '谁知', '多少', '非常', '十分', '已经', '早就', '早已', '更是', '更加', '总是',
  '总和', '总数', '总结', '全都', '全体', '全国', '全球', '全面', '然后', '别的', '别人', '好像', '像是',
  '决定', '决心', '参加', '到处', '一直', '一样', '一起', '一些', '一边', '一点', '一半', '五一', '五保',
  '四大', '四周', '五十',
  // 第二批：项目自己点名过的碎片，与抽象公文词汇
  '一尺', '本书', '本来', '玉音', '香脖', '乌头', '乌鱼', '沉井', '浮游', '注入', '摘自', '提请', '具有',
  '有所', '从事', '是从', '来讲', '来说', '为主', '万岁', '主席', '官方', '就业', '习性', '偏向', '偏见',
  '做法', '作用', '具体', '有关', '有望', '有钱', '机会', '机遇', '机关', '方面', '两端', '一端', '端点',
  '南端', '百万', '织造', '锻打', '锻造', '尾羽', '河床', '流泉', '热泉', '泉眼', '气息', '气闷', '沉闷',
  '万尾', '教主', '注定', '随机', '随意', '一刀', '大刀', '单刀',
  '把头', '怎地', '忽地', '忘情', '八旗', '单行', '单纯',
]);

/** 家人称呼以外的叠字（爸爸、妈妈、奶奶）不成词 */
const REDUP_OK = new Set([
  '妈妈', '爸爸', '奶奶', '爷爷', '妹妹', '姐姐', '弟弟', '叔叔', '哥哥', '娃娃', '宝宝', '星星', '婆婆', '公公',
]);

/** 一个词能不能上「一页」：两个字的、不是叠字、不在排除表里。
 *  数量短语（八月、一条、一片）留给早期关：那里的字凑不出别的词，而这些至少指着一样东西 */
export function wordOk(word) {
  if ([...word].length !== 2) return false;
  if (WORD_STOP.has(word)) return false;
  if (word[0] === word[1] && !REDUP_OK.has(word)) return false;
  return true;
}

// ü 的四种带调写法在 NFD 下会被拆成 u + 两点 + 调号，先换掉再拆，否则 ǖ 会退成 u
export const baseOf = (py) =>
  py
    .replace(/[üǖǘǚǜ]/g, 'v')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const pyOf = (word) =>
  [...word]
    .map((ch) => BY_CH.get(ch)?.py ?? '')
    .join(' ');

const shares = (a, b) => [...a].some((ch) => b.includes(ch));

/** 从候选里挑最多 3 个：先挑与其他词共享字最多的那个当锚，之后优先挂在链上 */
export function pickWords(cand, want = 3) {
  const links = new Map(cand.map((word) => [word, cand.filter((other) => other !== word && shares(other, word)).length]));
  const ordered = [...cand].sort((a, b) => links.get(b) - links.get(a));
  const out = [];
  for (const word of ordered) {
    if (out.length >= want) break;
    if (!out.length || out.some((picked) => shares(picked, word))) out.push(word);
  }
  // 共享字的挑不满，就把剩下的按顺序补进来：宁可不那么对立，也要把一页凑出来
  for (const word of ordered) {
    if (out.length >= want) break;
    if (!out.includes(word)) out.push(word);
  }
  return out.map((w) => ({ w, py: pyOf(w) }));
}

const twoCharWords = (ch) => (WORDS_OF.get(ch) ?? []).filter((w) => [...w].length === 2);

/** 一关的候选词：两个字都见过，且至少一个字是本关的。seen 由调用方按关卡顺序累积 */
export function charCandidates(level, seen) {
  const inLevel = new Set(level.chars);
  const inside = [];
  const outside = [];
  for (const ch of level.chars) {
    for (const word of twoCharWords(ch)) {
      if (!wordOk(word)) continue;
      const cs = [...word];
      if (!cs.every((c) => seen.has(c))) continue;
      if (inside.includes(word) || outside.includes(word)) continue;
      (cs.every((c) => inLevel.has(c)) ? inside : outside).push(word);
    }
  }
  return [...inside, ...outside];
}

/** 一个拼音关的候选词：每个字的音节都落在这个关的池子里 */
export function pyCandidates(level) {
  if (level.words) return annotateWords.map((row) => row.w);
  const pool = new Set(syllables.filter((s) => level.pools.includes(s.pool)).map((s) => s.base));
  const cand = [];
  for (const entry of wordsJson) {
    for (const word of entry.words) {
      const cs = [...word];
      if (!wordOk(word) || cand.includes(word)) continue;
      const readable = cs.every((c) => {
        const e = BY_CH.get(c);
        return e && e.py && pool.has(baseOf(e.py));
      });
      if (readable) cand.push(word);
    }
  }
  return cand;
}

/** 每关的候选词与最终那三个。候选留一份给自检判断「能不能共享字」 */
/** 一关最多备几个词：一节课最多 12 题，备多了也永远用不上，白占音轨 */
const MAX_WORDS = 12;

/** 先保证「一页」那三个是对立最强的，剩下的按原顺序补齐——做题时可拼的词越多越好 */
function fullPool(cand, cap) {
  const head = pickWords(cand, 3).map((x) => x.w);
  const rest = cand.filter((word) => !head.includes(word));
  return [...head, ...rest].slice(0, cap).map((w) => ({ w, py: pyOf(w) }));
}

export function pagePlan() {
  const seen = new Set();
  const out = [];
  for (const level of charLevels) {
    for (const ch of level.chars) seen.add(ch);
    const cand = charCandidates(level, seen);
    out.push({ id: level.id, cand, page: fullPool(cand, Math.max(3, Math.min(MAX_WORDS, level.practice))) });
  }
  for (const level of PY_LEVEL_POOLS) {
    const cand = pyCandidates(level);
    // 拼音的「一页」就是三个词的注音朗读，不需要备货
    out.push({ id: level.id, cand, page: pickWords(cand) });
  }
  return out;
}

export function buildPages() {
  return Object.fromEntries(pagePlan().map(({ id, page }) => [id, page]));
}
