// 字形子集：识字字表里全部汉字（689） + 偏旁 + 英语短语用到的字母 → public/fonts/wenkai-subset.woff2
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
// 英语短语的字母也要进这一套：英文如果交给系统字体，一屏里会并排站着两种笔
const english = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/data/enLevels.json'), 'utf8'))
  .flatMap((level) => level.phrases.map((phrase) => phrase.text))
  .join('');

// 字 + 偏旁部件：归族题要单独显示「氵」「扌」这类部件，它们也必须是这套字形
const text = [...new Set([...chars.map((c) => c.ch), ...families.map((f) => f.component), ...english])].sort().join('');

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
