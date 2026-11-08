// 一条台词的音频文件名。
//
// 「这段声音是怎么合成出来的」全部写进键里：换了音色、语速或剪法就该换文件，
// 否则旧声音会被当成新的留在目录里，孩子听到的还是上一版。
//
// 默认音色与语速由调用方传入，不在这里写死：中文那 2321 条的历史键形如
// `sha1(默认音色|默认语速|台词)`，缺省值一旦换个写法，全库都要重做。
import crypto from 'node:crypto';

/**
 * @param {{ said: string, keep?: string, voice?: string, rate?: string }} line
 * @param {{ voice: string, rate: string }} defaults 只给没自带嗓音的台词用
 */
export function clipKey(line, defaults) {
  const voice = line.voice ?? defaults.voice;
  const rate = line.rate ?? defaults.rate;
  const mark = `${voice}|${rate}|${line.said}${line.keep ? `|${line.keep}` : ''}`;
  return crypto.createHash('sha1').update(mark).digest('hex').slice(0, 12);
}
