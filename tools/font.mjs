// 识字字形字体：content.json 里全部汉字 → public/fonts/wenkai-subset.woff2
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

const content = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/learn/data/content.json'), 'utf8'));
const chars = [...new Set(content.chars.map((c) => c.ch))].sort().join('');

fs.mkdirSync(path.dirname(TEXT), { recursive: true });
fs.writeFileSync(TEXT, chars);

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

const kb = (fs.statSync(OUT).size / 1024).toFixed(0);
console.log(`${chars.length} 字 → public/fonts/wenkai-subset.woff2 (${kb}KB)`);
