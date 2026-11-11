// 把 URL 画成终端二维码：给手机扫一下就能打开局域网地址，不用手敲 IP。
//
// 用法：node tools/qr.mjs http://192.168.31.20:5173
//
// 两个约束决定了画法，换别的库/别的选项都会坏：
//   1. 颜色显式给 24 位前景+背景，不靠终端前景色——浅底终端会把默认画法画成反相码，扫不出
//   2. 用 '▀' 一字符盖上下两模块——每模块独占一行时，终端行距会在模块间留白缝
import QRCode from 'qrcode';

const QUIET = 2; // 静区，少于 2 个模块时部分扫码器直接拒读
const INDENT = 2; // 与 dev.sh 里地址行的缩进对齐，否则左边贴着终端边缘
const url = process.argv[2];

if (!url) {
  console.error('用法：node tools/qr.mjs <url>');
  process.exit(2);
}

const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' });
const n = modules.size;
const size = n + QUIET * 2;

const isDark = (r, c) => {
  const br = r - QUIET;
  const bc = c - QUIET;
  return br >= 0 && bc >= 0 && br < n && bc < n && modules.get(br, bc) === 1;
};

let out = '';
const pad = ' '.repeat(INDENT);
for (let r = 0; r < size; r += 2) {
  let line = pad;
  for (let c = 0; c < size; c++) {
    const up = isDark(r, c) ? 0 : 255;
    const down = isDark(r + 1, c) ? 0 : 255;
    line += `\x1b[38;2;${up};${up};${up}m\x1b[48;2;${down};${down};${down}m▀`;
  }
  out += line + '\x1b[0m\n';
}
process.stdout.write(out);
