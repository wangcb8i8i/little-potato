/**
 * 画花园的素材：程序化「画」位图，不是用代码画矢量。
 *
 * 关键手艺：**一支叶子笔 + 一笔一笔戳**。
 * 从噪声里长形状只能得到软的团块；手绘的可信度来自「每一笔都有自己的边和明暗」。
 * 所以先做 stampLeaf（一片带边的叶），再用它按深度从后往前堆成灌木。
 *
 * 用法：node tools/paint-garden.mjs   → public/garden/*.png
 */
import { PNG } from 'pngjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../public/garden');
mkdirSync(OUT, { recursive: true });

/* ------------------------------------------------ 工具 */

function hash2(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const smooth = (t) => t * t * (3 - 2 * t);
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const a = hash2(xi, yi), b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  const u = smooth(xf), v = smooth(yf);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
function fbm(x, y, oct = 3) {
  let s = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) {
    s += amp * vnoise(x * f, y * f);
    f *= 2;
    amp *= 0.5;
  }
  return s;
}
/** 确定性随机：同一张图每次生成一样，改参数才变 */
function rng(seed) {
  let a = Math.imul(seed * 1000 + 7, 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  return { w, h, data: new Float32Array(w * h * 4) };
}
function over(px, i, r, g, b, a) {
  const ia = 1 - a;
  px.data[i] = px.data[i] * ia + r * a;
  px.data[i + 1] = px.data[i + 1] * ia + g * a;
  px.data[i + 2] = px.data[i + 2] * ia + b * a;
  px.data[i + 3] = Math.min(1, px.data[i + 3] * ia + a);
}
function save(px, name) {
  const png = new PNG({ width: px.w, height: px.h });
  for (let i = 0; i < px.w * px.h; i++) {
    const a = Math.round(px.data[i * 4 + 3] * 255);
    const k = a / 255 || 1;
    png.data[i * 4] = Math.min(255, Math.round(px.data[i * 4] / k));
    png.data[i * 4 + 1] = Math.min(255, Math.round(px.data[i * 4 + 1] / k));
    png.data[i * 4 + 2] = Math.min(255, Math.round(px.data[i * 4 + 2] / k));
    png.data[i * 4 + 3] = a;
  }
  writeFileSync(resolve(OUT, name), PNG.sync.write(png));
  console.log('  →', name, `${px.w}×${px.h}`);
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* ------------------------------------------------ 叶子笔 */

/**
 * 一笔：一片叶子。叶柄在 (x,y)，朝向 angle（0 = 朝上），长 len。
 * 三样东西构成体积：**边压深**、**中脉提亮**、**左上的一块高光**。
 * 少任何一样，它就退回"扁平色块"。
 */
function stampLeaf(px, { x, y, angle, len, palette, alpha = 1, seed = 1, grain = 1, flat = false }) {
  const [cBase, cTip, cRim, cLight] = palette;
  const wid = len * 0.40;
  const cos = Math.cos((angle * Math.PI) / 180);
  const sin = Math.sin((angle * Math.PI) / 180);
  const R = Math.ceil(len * 1.05);
  const x0 = Math.max(0, Math.floor(x - R)), x1 = Math.min(px.w - 1, Math.ceil(x + R));
  const y0 = Math.max(0, Math.floor(y - R)), y1 = Math.min(px.h - 1, Math.ceil(y + R));

  for (let py = y0; py <= y1; py++) {
    for (let pxi = x0; pxi <= x1; pxi++) {
      const dx = pxi - x;
      const dy = py - y;
      // 逆旋转到笔的本地坐标：t 沿叶长，u 横向
      const t = (dx * sin + dy * -cos) / len;
      if (t < 0 || t > 1.02) continue;
      const u = (dx * cos + dy * sin) / wid;
      // t 可以到 1.02，那一段 sin(πt) 是负数，pow 会得 NaN。
      // NaN 能骗过下面所有 `<= 0` 的判断，一路写进缓冲区把像素毁掉——所以必须在这里夹住。
      const sn = Math.sin(Math.PI * Math.pow(clamp01(t), 0.78));
      if (!(sn > 0)) continue;
      const w = Math.pow(sn, 0.62);
      if (!(w > 0)) continue;

      // 轮廓被极轻的噪声揉一下，边不齐但结构还在
      const wob = (fbm(pxi * 0.07 + seed, py * 0.07, 2) - 0.5) * 0.11;
      const inside = w + wob - Math.abs(u);
      if (inside <= 0) continue;
      const a = clamp01(inside / 0.018) * alpha;
      if (!Number.isFinite(a) || a <= 0.004) continue;

      // 打底模式：只出剪影，不出明暗。用来保证覆盖，避免相邻叶之间漏缝
      if (flat) {
        over(px, (py * px.w + pxi) * 4, cBase[0], cBase[1], cBase[2], a);
        continue;
      }

      // 底色：叶柄深、叶尖亮
      let col = mix(cBase, cTip, clamp01(t * 1.05));
      // 边压深：这一条给了叶子"厚度"
      const rim = clamp01(1 - inside / 0.16);
      col = mix(col, cRim, rim * 0.68);
      // 中脉 + 两条侧脉，**必须乘 (1-rim)**：边上的 alpha 很小，
      // 亮色在低 alpha 下会留下一圈浅色接缝，一叠就成蛛网
      const ink = 1 - rim;
      const mid = Math.exp(-Math.pow(u / 0.16, 2)) * 0.30 * ink;
      const side = Math.exp(-Math.pow((Math.abs(u) - w * 0.55) / 0.13, 2)) * 0.14 * ink;
      col = mix(col, cLight, Math.min(0.5, mid + side));
      // 高光：叶子的左上，同样不能糊到边上
      const hx = (u + 0.34) / 0.62, hy = (t - 0.66) / 0.5;
      const lit = Math.max(0, 1 - (hx * hx + hy * hy)) ** 1.5;
      col = mix(col, cLight, lit * 0.42 * ink);
      // alpha 越低越往边色靠，消掉半透明的浅色雾
      col = mix(col, cRim, clamp01(1 - a * 2.2) * 0.55);

      const g = 0.93 + fbm(pxi * 0.5 + seed * 7, py * 0.5, 3) * 0.14;
      const blot = (fbm(pxi * 0.035 + seed, py * 0.035, 2) - 0.5) * 0.10 * grain;
      over(px, (py * px.w + pxi) * 4, col[0] * (g + blot), col[1] * (g + blot), col[2] * (g + blot), a);
    }
  }
}

const PAL = {
  deep: [[64, 112, 54], [124, 176, 92], [30, 62, 32], [190, 226, 150]],
  new: [[132, 182, 110], [204, 232, 158], [88, 138, 78], [236, 250, 196]],
  dry: [[150, 124, 62], [214, 190, 116], [104, 82, 40], [244, 230, 168]],
  dead: [[110, 86, 54], [166, 138, 96], [72, 54, 34], [206, 186, 142]],
};

/* ------------------------------------------------ 单叶素材 */

function paintLeaf(size, key, seed) {
  const px = canvas(size, size);
  stampLeaf(px, {
    x: size / 2,
    y: size - size * 0.06,
    angle: 0,
    len: size * 0.9,
    palette: PAL[key],
    seed,
  });
  return px;
}

/* ------------------------------------------------ 茎 */

function paintStem(w, h, seed) {
  const px = canvas(w, h);
  const r = rng(seed);
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    const cx = w / 2 + Math.sin(t * 2.2) * w * 0.10;
    const half = w * 0.085 * (1 - t * 0.55);
    for (let x = 0; x < w; x++) {
      const inside = half - Math.abs(x - cx);
      if (inside <= -1.2) continue;
      const a = clamp01(inside / 1.4);
      const side = (x - cx) / half;
      let col = mix([118, 158, 92], [76, 112, 62], t);
      col = mix(col, [196, 224, 160], Math.max(0, -side) ** 1.4 * 0.55);
      col = mix(col, [46, 70, 38], Math.max(0, side) ** 1.2 * 0.5);
      col = mix(col, [34, 54, 30], clamp01(1 - inside / 2.4) * 0.45);
      const g = 0.94 + fbm(x * 0.7 + seed, y * 0.7, 3) * 0.13 + (r() - 0.5) * 0.02;
      over(px, (y * w + x) * 4, col[0] * g, col[1] * g, col[2] * g, a * 0.98);
    }
  }
  return px;
}

/**
 * 一丛：几十笔叶子从下往上叠，后排先画（更暗更小），前排后画。
 * 这一条是"像画的"和"像团块"的分界——必须一笔一笔。
 */
function paintShrub(size, keys, seed, count) {
  const px = canvas(size, size);
  const r = rng(seed);
  const cx = size / 2;
  const baseY = size * 0.92;

  // 一层影，把丛压在土上（不铺衬底：衬底会露在叶子外面，成一团暗色）
  for (let i = 0; i < 120; i++) {
    const a = r() * Math.PI * 2;
    const rr = Math.sqrt(r());
    const x = cx + Math.cos(a) * rr * size * 0.30;
    const y = baseY - Math.abs(Math.sin(a)) * rr * size * 0.05;
    over(px, (Math.round(y) * size + Math.round(x)) * 4, 58, 78, 48, 0.05 * (1 - rr));
  }

  // 密而小的笔触：叶子一大，丛就变成一堆鹅卵石；一稀，alpha 就漏成蛛网
  const items = [];
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const rr = Math.sqrt(r());
    const spread = 0.30;
    const x = cx + Math.cos(a) * rr * size * spread;
    const y = baseY - size * 0.12 - Math.abs(Math.sin(a) * 0.62 + 0.38) * rr * size * 0.52;
    const depth = clamp01((baseY - y) / (size * 0.62));
    items.push({
      x,
      y,
      depth,
      ang: (r() - 0.5) * 170,
      len: size * (0.085 + r() * 0.05) * (0.78 + depth * 0.42),
      seed: i + seed,
    });
  }
  items.sort((p, q) => p.depth - q.depth);

  // 第一遍：把整丛的剪影铺满。每片放大 7%，相邻叶必然叠上，alpha 缝就没了。
  // 这一遍是"打底"，颜色用最深的暗绿，后面露出来的边正好当成叶间的影。
  const under = [[34, 56, 32], [34, 56, 32], [34, 56, 32], [34, 56, 32]];
  for (const it of items) {
    stampLeaf(px, {
      x: it.x,
      y: it.y,
      angle: it.ang,
      len: it.len * 1.07,
      palette: under,
      seed: it.seed,
      alpha: 1,
      flat: true,
    });
  }

  // 第二遍：细节笔触，从后往前压上去
  for (const it of items) {
    const key = it.depth > 0.58 ? keys[0] : keys[1];
    stampLeaf(px, {
      x: it.x,
      y: it.y,
      angle: it.ang,
      len: it.len,
      palette: PAL[key],
      seed: it.seed,
      alpha: 1,
      grain: 1,
    });
  }
  return px;
}

/* ------------------------------------------------ 纸 */

function paintPaper(size) {
  const px = canvas(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fine = fbm(x * 1.1, y * 1.1, 2);
      const fiber = fbm(x * 0.10, y * 0.46, 3);
      const k = 0.972 + fine * 0.032 + (fiber - 0.5) * 0.028;
      over(px, (y * size + x) * 4, 255 * k, 249 * k, 238 * k, 1);
    }
  }
  return px;
}

/* ------------------------------------------------ 输出 */

console.log('画花园素材 →', OUT);
save(paintLeaf(200, 'deep', 3.1), 'leaf-deep.png');
save(paintLeaf(200, 'new', 5.7), 'leaf-new.png');
save(paintLeaf(200, 'dry', 8.2), 'leaf-dry.png');
save(paintLeaf(200, 'dead', 11.4), 'leaf-dead.png');
save(paintStem(48, 300, 2.1), 'stem.png');
save(paintShrub(240, ['deep', 'deep'], 4.4, 132), 'shrub-a.png');
save(paintShrub(220, ['new', 'deep'], 9.6, 112), 'shrub-b.png');
save(paintShrub(200, ['dry', 'dry'], 13.2, 104), 'shrub-dry.png');
save(paintPaper(256), 'paper.png');
console.log('完成');
