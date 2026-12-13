// 字形子集：识字字表里全部汉字（689） + 偏旁 + 英语的译文用字 → public/fonts/wenkai-subset.woff2
// 依赖 python3 + fonttools/brotli（pip install fonttools brotli），源字体放 .scratch/font/
// 字形是识字内容本身，不能交给系统字体决定；新增字后重跑本脚本。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('../', import.meta.url).pathname;
const SOURCE = path.join(ROOT, '.scratch/font/LXGWWenKaiLite-Regular.ttf');
const TEXT = path.join(ROOT, '.scratch/font/chars.txt');
const OUT = path.join(ROOT, 'public/fonts/wenkai-subset.woff2');

if (!fs.existsSync(SOURCE)) {
  console.error(`缺少源字体：${SOURCE}\n下载 LXGWWenKaiLite-Regular.ttf（OFL）后放到该路径再重跑。`);
  process.exit(1);
}

const chars = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/data/chars.json'), 'utf8'));
const families = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/data/families.json'), 'utf8'));
// 英语那一科的中文译文也要在这一套字形里：一屏并排两种笔，比不写中文更糟
const english = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/data/enScenes.json'), 'utf8'));
const gloss = english
  .flatMap((level) => [...level.lines.map((line) => line.zh), ...level.turns.map((turn) => turn.zh)])
  .join('');
// 读的诗：一个字缺字形，那一句里就只有它换了另一支笔
const poems = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/data/readings.json'), 'utf8'))
  .flatMap((reading) => reading.lines.map((line) => line.zh))
  .join('');
// 句读也是字形：漏了它们，标点会退回系统字体
const PUNCT = '。，！？、：；（）……—“”';
// 拼音的字母与调号：四线格里的 a 和词牌上的 a 必须是同一支笔
const PINYIN = 'abcdefghijklmnopqrstuvwxyzüāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ';

// 字 + 偏旁部件 + 译文 + 句读
const text = [
  ...new Set([
    ...chars.map((c) => c.ch),
    ...families.map((f) => f.component),
    ...gloss,
    ...poems,
    ...PUNCT,
    ...PINYIN,
  ]),
].sort().join('');

fs.mkdirSync(path.dirname(TEXT), { recursive: true });
fs.writeFileSync(TEXT, text);

execFileSync(
  'python3',
  [
    '-m', 'fontTools.subset', SOURCE,
    `--text-file=${TEXT}`,
    '--flavor=woff2',
    `--output-file=${OUT}`,
    '--layout-features=',
    '--no-hinting',
    '--desubroutinize',
    '--drop-tables+=DSIG',
  ],
  { stdio: 'inherit' },
);

// 把子集覆盖的字存一份，`npm run verify` 才能在不依赖 python 的情况检查字形覆盖
fs.writeFileSync(path.join(ROOT, 'src/learn/data/fontCoverage.json'), JSON.stringify([...text]) + '\n');

const kb = (fs.statSync(OUT).size / 1024).toFixed(0);
console.log(`${text.length} 个字形 → public/fonts/wenkai-subset.woff2 (${kb}KB)`);
