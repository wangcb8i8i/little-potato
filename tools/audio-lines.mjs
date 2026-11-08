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
  '听一听，是哪一个', '听一听，是第几声', '先看一遍，跟着读',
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
  '这两块合起来是哪个字', '点出所有带这个偏旁的字',
  '填两个数，先把前面的数凑成整十', '在数字板上拿一个数放进去',
  '先听一句话，定用加还是用减', '把十位和个位分别填上',
  '今天做过啦，明天再来',
  '我们已经连着来了好几天，今天再来一次吧',
  // 读一页：他说一遍 → 小土豆照着他的读一遍 → 他判断像不像。
  // 小土豆念的是什么，由 pages.json 同页的另一个词给出，不在这份清单里
  '大声读出来',
  '点小土豆，他就跟着你读',
  '小土豆读得对不对',
  '把它递给小土豆',
  '小土豆会读了',
  '今天你读下来这一页',
  // 答错第一击的诊断：只说缺哪一块，不说答案
  '声母换一个',
  '韵母换一个',
  '标错地方了',
  '调不对，再听一遍',
  '第一步不对',
  '第二步不对',
];

/**
 * 引擎读不出孤立的三声「我」：`wǒ` 与汉字「我」合成结果逐字节相同，基频 240Hz 全程平（跨度 0.7 半音），
 * 与一声同高——孩子听成「wō」。8 个中文音色、4 档语速、问号/叹号/句号都不改变这一点。
 * 放进短语末尾才是真 214（「是，我」→ 我 = 222→200→242Hz），所以这条借载句合成、再剪掉载句。
 */
const CARRIER = new Map([['wo3', { said: '是，我', keep: 'tail' }]]);

/**
 * @param {URL} root 仓库根目录（带结尾斜杠的 URL）
 * @returns {Map<string, string | { said: string, keep: 'tail' }>} 查找串 → 朗读串（或载句 + 剪法）
 */
export function collectLines(root) {
  const read = (path) => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
  const lines = new Map();
  const add = (key, said = key) => {
    if (!key || lines.has(key)) return;
    lines.set(key, CARRIER.get(key) ?? said);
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

  return lines;
}
