/** 6 个单韵母的四个声调符号，标调表只此一份 */
const TONED: Record<string, string> = {
  a: 'āáǎà',
  o: 'ōóǒò',
  e: 'ēéěè',
  i: 'īíǐì',
  u: 'ūúǔù',
  v: 'ǖǘǚǜ',
};

/** 标哪几个字母上：有 a 标 a，没有 a 就标 o 或 e，iu/ui 标后一个元音 */
function markIndex(base: string): number {
  for (const vowel of ['a', 'o', 'e']) {
    const index = base.indexOf(vowel);
    if (index >= 0) return index;
  }
  for (let i = base.length - 1; i >= 0; i--) {
    if (TONED[base[i]]) return i;
  }
  return -1;
}

/**
 * 朗读串（数字调）→ 规范带调写法：ba1 → bā、liu2 → liú、v4 → ǜ、jun1 → jūn。
 * j/q/x 后的 ü 拼写为 u，所以 ju4 直接得到 jù，不需要额外的去两点规则。
 */
export function displaySyllable(speak: string): string {
  const tone = Number(speak.slice(-1));
  // 数据里 ü 有两种写法（v 与 ü）；标调表只认 v，先归一到 v，输出时再变回 ü
  const base = speak.replace(/[1-5]$/, '').replace(/ü/g, 'v');
  const plain = base.replace(/v/g, 'ü');
  if (!(tone >= 1 && tone <= 4)) return plain;
  const index = markIndex(base);
  if (index < 0) return plain;
  const marked = TONED[base[index]][tone - 1];
  return base.slice(0, index).replace(/v/g, 'ü') + marked + base.slice(index + 1).replace(/v/g, 'ü');
}

/** i / u / ü 单独成音节时，汉语拼音写作 yi / wu / yu */
const STANDALONE: Record<string, string> = { i: 'yi', u: 'wu', v: 'yu' };

/**
 * 喂给语音引擎的串（声调 1–4）。
 *
 * 用带调拼音而不是汉字，因为汉字有多音字风险：实测「长」读 zhǎng、「绿」读 lù、
 * 「数」读 shǔ、「乐」读 lè、「只」读错，而带调拼音与同音汉字合成结果波形一致。
 *
 * 单独成音节的 i / u / ü 必须写规范式：直接喂 ī、ū、ǖ，引擎一个字也不出。
 */
export function spokenSyllable(speak: string): string {
  const tone = Number(speak.slice(-1));
  const base = speak.replace(/[1-5]$/, '').replace(/ü/g, 'v');
  if (!(tone >= 1 && tone <= 4)) {
    throw new Error(`${speak} 不是 1–4 声，引擎读不出中性调，只能用汉字`);
  }
  return displaySyllable(`${STANDALONE[base] ?? base}${tone}`);
}

/**
 * 识字的朗读串：1–4 声走拼音（避开多音字），轻声只能走汉字——
 * 引擎把「de」读成别的声音，而「的」本身读的就是中性调。
 */
export function spokenChar(char: string, speak: string): string {
  return speak.endsWith('5') ? char : spokenSyllable(speak);
}
