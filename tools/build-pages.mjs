// 写出每一关的一页词：src/learn/data/pages.json
// 挑选规则在 tools/pages.mjs（生成与自检共用同一份）。
import fs from 'node:fs';
import { buildPages, pagePlan } from './pages.mjs';

const pages = buildPages();
fs.writeFileSync(new URL('../src/learn/data/pages.json', import.meta.url), `${JSON.stringify(pages)}\n`);

const flat = Object.values(pages).flat();
const short = Object.entries(pages).filter(([, list]) => list.length < 3);
const unlinked = pagePlan().filter(({ cand, page }) => {
  if (page.length < 2) return false;
  const hasPair = cand.some((a, i) => cand.some((b, j) => i !== j && [...a].some((ch) => b.includes(ch))));
  const linked = page.some((a, i) => page.some((b, j) => i !== j && [...a.w].some((ch) => b.w.includes(ch))));
  return hasPair && !linked;
});

console.log(`一页 ${Object.keys(pages).length} 关 / ${flat.length} 个词 / ${new Set(flat.map((p) => p.w)).size} 个不同词`);
console.log(`不足 3 个词的关：${short.map(([id, l]) => `${id}(${l.length})`).join(' ') || '无'}`);
console.log(`候选里有共享字、页里没用上：${unlinked.map(({ id }) => id).join(' ') || '无'}`);
