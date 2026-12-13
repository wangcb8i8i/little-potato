// 运行时所有要念的台词：内容数据 + 代码里写死的短语 → 朗读串。
// 生成音频（tools/audio.mjs）与自检（tools/verify-content.mjs）共用这一份；
// 两边各写一份枚举，就会像数学示范卡那样悄悄漏掉，运行时退回浏览器引擎换一把嗓子。
import fs from 'node:fs';
import { spokenChar, spokenSyllable } from '../src/learn/pinyin.ts';
import { cnNumber, localizeNumbers, mathSpeech } from '../src/speech/numbers.ts';

/** 界面语音：不在任何内容数据里，换一句就得手动加到这里 */
const PHRASES = [
  '口算', '拼音', '识字',
  '对了', '真棒', '答对了', '好厉害',
  '听一听，是哪一个字', '看这个字，选一张图', '听一听，是哪一组字母',
  '听一听，是哪一个', '听一听，是第几声', '先听一遍', '先看一遍，听它说',
  '听到几个，就摆几个', '有一句它念错了，再点一次它就改口',
  '听一个词，选出它的拼音', '这个音还能写成哪些字',
  '听一听，把它拼出来', '再试一次', '这次先到这里，明天接着来',
  // 每题顶上那句任务说明（见 src/learn/hints.ts，自检会与这里对账）
  '听一听，是哪一个', '听一听，是哪一个字', '听一个词，把它拼出来',
  '接着上次，从中间继续',
  '今天全对啦', '今天大部分都对了', '有几道下次再练练',
  '明天还在这儿等你', '小土豆陪你一起走', '今天的草地开满了花',
  '小土豆在这儿，我们开始吧',
  '今天已经做过啦，还想再来一次吗',
  '我叫小土豆，我们一起做三件事',
  '今天也一起做三件事吧',
  '明天还会见到这几块', '明天还会见到新的音节',
  '听一听，把两块推到中间', '听一听，标在哪、是第几声',
  '听这个词，圈出来的那个字是第几声',
  '这两块合起来是哪个字', '点出所有带这个偏旁的字',
  '填两个数，先把前面的数凑成整十', '只填一个数：还差几个，才凑成整十',
  '看一眼，记住它，再把它找出来', '听清楚，看仔细，是哪一个字', '在数字板上拿一个数放进去',
  '先听一句话，定用加还是用减', '把十位和个位分别填上',
  '今天做过啦，明天再来',
  // 读那一屏：没有一句写在屏幕上，豆子被点时才说
  '点一句，它念给你听；点小喇叭，整篇念一遍',
  '我们已经连着来了好几天，今天再来一次吧',
  // 读一页：他说一遍 → 小土豆照着他的读一遍 → 他判断像不像。
  // 小土豆念的是什么，由 pages.json 同页的另一个词给出，不在这份清单里
  '大声读出来',
  '点小土豆，他就跟着你读',
  '小土豆读得对不对',
  '它念的是哪一个',
  '把它递给小土豆',
  // 算术：同一道退位减的两条路（对照屏上每栏一句）
  '先把零头减掉，减到十',
  '先把零头减掉，减到整十',
  '先从十里减，再把零头加回来',
  '先借一个十过来减，再把整十加回来',
  // 描红那一拍
  '跟着点，一笔一笔写',
  '小土豆会读了',
  '今天你读下来这一页',  // 答错第一击的诊断：只说缺哪一块，不说答案
  '声母换一个',
  '韵母换一个',
  '标错地方了',
  '调不对，再听一遍',
  '第一步不对',
  '第二步不对',
  // 英语的三道题面：听清、听懂、说
  '听一听，哪一条跟它一模一样',
  '他说完了，你说哪一句',
  '听一遍，跟着他说',
  // 其余题型的第一击诊断：说缺口、不说答案
  '第一个字不对',
  '第二个字不对',
  '还有别的字也是这个偏旁',
  '有一个字不带这个偏旁',
  '还有别的字也是这个音',
  '有一个字的音不一样',
  '左边那格不对',
  '右边那格不对',
  '前面那块不一样',
  '后面的不一样',
  '你点的字读别的音',
];

/**
 * 引擎读不出孤立的三声「我」：`wǒ` 与汉字「我」合成结果逐字节相同，基频 240Hz 全程平（跨度 0.7 半音），
 * 与一声同高——孩子听成「wō」。8 个中文音色、4 档语速、问号/叹号/句号都不改变这一点。
 * 放进短语末尾才是真 214（「是，我」→ 我 = 222→200→242Hz），所以这条借载句合成、再剪掉载句。
 */
const CARRIER = new Map([['wo3', { said: '是，我', keep: 'tail' }]]);

/**
 * 英语的音色与语速。中文 −20% 是给「听懂指令」留的余量，英语整句照抄会拖得不像话。
 * −40%：家长与孩子在真机上听过两档后的取值（－30% 仍快）。
 * 引擎的下限是 −50%，再往下时长不再变——要更清楚只能靠停颐切句。
 */
export const EN_VOICE = 'en-US-AriaNeural';
const EN_RATE = '-40%';

/** 中文默认 −20%；诗再慢一档，一秒钟 2 个半音节上下（见 .cognition/world/voice.md） */
const POEM_RATE = '-45%';

/**
 * 白话故事比诗快一档：诗的节奏靠句读撑着，同样的语速念十来个字的白话句子会拖成念经。
 * 韵文（诗 / 儿歌 / 谜语 / 对韵）全部走 POEM_RATE。
 */
const STORY_RATE = '-35%';

/**
 * @param {URL} root 仓库根目录（带结尾斜杠的 URL）
 * @returns {Map<string, string | { said: string, keep?: 'tail', voice?: string, rate?: string }>} 查找串 → 朗读串（或载句 + 剪法 / 自带嗓音）
 */
export function collectLines(root) {
  const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
  const lines = new Map();
  const add = (key, said = key) => {
    if (!key || lines.has(key)) return;
    lines.set(key, CARRIER.get(key) ?? said);
  };
  /**
   * 自带嗓音的台词。中文那 2321 条走上面的 `add`，不许换写法：
   * 没有 voice 的行才落回全局音色，键才会与历史逐字节相同。
   */
  const addVoiced = (key, voice, rate) => {
    if (!key || lines.has(key)) return;
    lines.set(key, { said: key, voice, rate });
  };
  /** 只换语速、不换嗓音：诗比练习念得慢，但还得是小土豆那把嗓子 */
  const addSlower = (key, rate) => {
    if (!key || lines.has(key)) return;
    lines.set(key, { said: key, rate });
  };

  // 识字读音：轻声字只能喂汉字本身（见 pinyin.ts spokenChar）
  for (const ch of read('src/learn/data/chars.json')) add(ch.speak, spokenChar(ch.ch, ch.speak));

  // 归族题念的那个偏旁：没有 radicalName 的关直接念字形
  for (const level of read('src/learn/data/charLevels.json')) {
    const radical = level.radicalName ?? level.radical;
    if (radical) add(radical);
  }

  // 偏旁名称：三点水 / 木字旁……
  for (const family of read('src/learn/data/families.json')) if (family.name) add(family.name);

  // 音节 × 四个声调：拼读与标调都要随机挑调，四个调都得备
  for (const syl of read('src/learn/data/syllables.json')) {
    for (const tone of syl.tones) add(tone, spokenSyllable(tone));
  }

  for (const phrase of PHRASES) add(phrase);

  // 声母 m、f、t 的呼读音：音节表里没有 mo / fo / te，教卡上这三块原本静默
  add('mo1', spokenSyllable('mo1'));
  add('fo1', spokenSyllable('fo1'));
  add('te1', spokenSyllable('te1'));

  // 口算整句 + 情境题干（题干存阿拉伯数字，朗读时转中文）+ 位值
  const mathPool = read('src/learn/data/mathPool.json');
  for (const p of mathPool.problems) {
    add(mathSpeech(p.a, p.op, p.b));
    if (p.text) add(localizeNumbers(p.text));
  }
  for (const p of mathPool.place) add(cnNumber(p.value));

  // 数学的示范卡：凑十/借十的中间算式与口诀，题库里没有这些句子
  for (const cards of Object.values(read('src/learn/data/mathTeach.json'))) {
    for (const card of cards) add(card.speak);
  }

  // 一页词：识字关与拼音关的产物，孩子的收尾要听见自己读的这一页
  for (const page of Object.values(read('src/learn/data/pages.json'))) {
    for (const word of page) add(word.w);
  }

  // 读的东西：一句一条，孩子点哪句念哪句。念韵文比念指令慢一档：句读要听得出来，
  // 否则七言的节奏与五言一样，诗就只剩一串字。故事是另一个人说话的速度。
  for (const reading of read('src/learn/data/readings.json')) {
    const rate = reading.kind === 'story' ? STORY_RATE : POEM_RATE;
    for (const line of reading.lines) addSlower(line.zh, rate);
  }

  // 教词卡：每关三个字，每个字两个词。词与它后面的那句话都要念——
  // 那句话只念不上屏（字体子集只有字表里的字），所以它是孩子唯一能听到的「词指什么」。
  for (const list of Object.values(read('src/learn/data/charWords.json'))) {
    for (const entry of list) {
      for (const word of entry.words) {
        add(word.w);
        add(word.said);
      }
    }
  }

  // 英语句子：与中文不是一个嗓子。音色写在这里而不是全局，因为中文那批
  // 的键里写的是全局默认值——换全局音色会把中文整批重做。
  // 近邻也要念：听清那一屏的三条声音都是真的，缺一条那个喇叭就是哑的。
  for (const level of read('src/learn/data/enScenes.json')) {
    for (const line of level.lines) {
      addVoiced(line.text, EN_VOICE, EN_RATE);
      for (const near of line.near) addVoiced(near.text, EN_VOICE, EN_RATE);
    }
    for (const turn of level.turns) addVoiced(turn.ask, EN_VOICE, EN_RATE);
  }

  // 英语那一科的中文译文：走中文嗓子。它只在「说」那一屏出声（英文之后一遍），
  // 判定题上只有一个「看」的中文，耳朵留给英文
  for (const level of read('src/learn/data/enScenes.json')) {
    for (const line of level.lines) add(line.zh);
    for (const turn of level.turns) add(turn.zh);
  }

  return lines;
}
