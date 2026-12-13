// 生成算术仓的题池。
// 输出（入库）：src/learn/data/mathPool.json
//
// 两条规矩：
//  1. 题干由算式生成，不手写——旧版有 8 条「题干说减法、算式写加法」的错题，
//     根子就是题干和算式各写一遍、没人对账。
//  2. 每一类都给出「补过程」的两个中间数：凑十（8+5 → 8+2+3）、破十（13-5 → 13-3-2）。
//     孩子填的就是这两个数，填对顺序才算对。
import { writeFileSync } from 'node:fs';

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const cn = (n) => {
  if (n < 10) return DIGITS[n];
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const head = tens === 1 ? '十' : `${DIGITS[tens]}十`;
  return ones === 0 ? head : `${head}${DIGITS[ones]}`;
};

/** 情境模板：动词与量词按「加/减」分开写，题干与算式同源，不可能相反 */
const STORY = {
  '+': [
    ['盒子里有 {a} 块糖，又放进来 {b} 块，一共有几块？'],
    ['停车场有 {a} 辆车，又开来 {b} 辆，一共有几辆？'],
    ['盘子里有 {a} 个苹果，又放进 {b} 个，一共有几个？'],
    ['树上有 {a} 只鸟，又飞来 {b} 只，一共有几只？'],
    ['书架上有 {a} 本书，又放上 {b} 本，一共有几本？'],
    ['妈妈买了 {a} 个鸡蛋，又买了 {b} 个，一共有几个？'],
    ['桌上放着 {a} 支铅笔，又拿来 {b} 支，一共有几支？'],
    ['小明跳了 {a} 下绳，又跳了 {b} 下，一共跳了几下？'],
    ['池塘里有 {a} 只鸭，又游来 {b} 只，一共有几只？'],
    ['篮子里有 {a} 个鸡蛋，又放进 {b} 个，一共有几个？'],
  ],
  '-': [
    ['盒子里有 {a} 块糖，吃掉 {b} 块，还剩几块？'],
    ['停车场有 {a} 辆车，开走 {b} 辆，还剩几辆？'],
    ['盘子里有 {a} 个苹果，吃掉 {b} 个，还剩几个？'],
    ['树上有 {a} 只鸟，飞走 {b} 只，还剩几只？'],
    ['书架上有 {a} 本书，拿走 {b} 本，还剩几本？'],
    ['篮子里有 {a} 个鸡蛋，用了 {b} 个，还剩几个？'],
    ['池塘里有 {a} 只鸭，游走 {b} 只，还剩几只？'],
    ['桌上有 {a} 支铅笔，用掉 {b} 支，还剩几支？'],
    ['小明有 {a} 颗糖，吃掉 {b} 颗，还剩几颗？'],
    ['盒子里有 {a} 块饼干，分给妹妹 {b} 块，还剩几块？'],
  ],
};

/**
 * 比较类：题面问「多几」，算式还是减法。
 * 只能用 a > b 的成对题——否则「比…多几」就不是这道算式在说的话。
 */
const COMPARE = [
  '小明有 {a} 颗糖，小红有 {b} 颗，小明比小红多几颗？',
  '树上有 {a} 只鸟，草地上有 {b} 只，树上比草地上多几只？',
  '小明跳了 {a} 下绳，小红跳了 {b} 下，小明比小红多跳几下？',
  '哥哥有 {a} 支铅笔，弟弟有 {b} 支，哥哥比弟弟多几支？',
  '盘子里有 {a} 个苹果，篮子里有 {b} 个，盘子里比篮子里多几个？',
];

let storySeed = 0;
let compareSeed = 0;
/** 题面写阿拉伯数字（家长念着顺），朗读串再局部转成中文（见 speech/numbers.ts） */
function story(op, a, b) {
  const [template] = STORY[op][storySeed++ % STORY[op].length];
  return template.replace('{a}', String(a)).replace('{b}', String(b));
}

function compare(a, b) {
  const template = COMPARE[compareSeed++ % COMPARE.length];
  return template.replace('{a}', String(a)).replace('{b}', String(b));
}

const pool = [];
const push = (category, op, a, b, extra = {}) => {
  const answer = op === '+' ? a + b : a - b;
  if (answer < 0) return;
  pool.push({ id: `${category}-${a}${op === '+' ? 'p' : 'm'}${b}`, category, op, a, b, answer, ...extra });
};

// ---------- 20 以内 ----------

// 进位加：两个一位数加起来超过十，凑十法是唯一顺手的走法
for (let a = 2; a <= 9; a++) {
  for (let b = 2; b <= 9; b++) {
    if (a + b > 18 || a + b <= 10) continue;
    const first = 10 - a;
    push('carry20', '+', a, b, { steps: [first, b - first] });
  }
}

// 退位减：十几减一位数，个位不够减，破十法
for (let a = 11; a <= 18; a++) {
  for (let b = 2; b <= 9; b++) {
    const answer = a - b;
    if (answer < 1 || answer > 9) continue;
    const first = a - 10; // 先减到 10
    if (b <= first) continue; // 不退位，不属于这一类
    push('borrow20', '-', a, b, { steps: [first, b - first] });
  }
}

// ---------- 100 以内 ----------

// 不进位加 / 不退位减：个位相加不进、相减不借。
// 每类留 ~120 道就够三个多月不重复（每周 3–4 次 × 每次十来题）。
const plain = [];
for (let a = 11; a <= 88; a += 3) {
  for (const b of [2, 3, 4, 5, 6, 11, 12, 13, 21, 22, 23]) {
    if ((a % 10) + (b % 10) < 10) plain.push({ op: '+', a, b });
    if (b <= a && a % 10 >= b % 10) plain.push({ op: '-', a, b });
  }
}
for (let i = 0; i < plain.length; i += Math.max(1, Math.floor(plain.length / 120))) {
  const { op, a, b } = plain[i];
  push('plain100', op, a, b);
}

// 进位加 / 退位减（100 以内）
for (let a = 12; a <= 89; a += 2) {
  for (const b of [7, 8, 9, 6, 5]) {
    if ((a % 10) + b >= 10 && a + b <= 100) {
      const first = 10 - (a % 10);
      // 加完正好是整十（12+8）没有「剩下的」可填，补过程就不成立了
      if (b - first > 0) push('carry100', '+', a, b, { steps: [first, b - first] });
    }
  }
  for (const b of [6, 7, 8, 9]) {
    // 个位是 0 的（20−6）没有「先减到整十」这一步，凑不出两个空
    if (a % 10 > 0 && a % 10 < b && a - b >= 10) {
      const first = a % 10;
      if (b - first > 0) push('carry100', '-', a, b, { steps: [first, b - first] });
    }
  }
}

// 位值：两位数拆成十位与个位。
// 按步长扫描会让个位只剩 1 和 6（n += 5），孩子学会的是「个位不是 1 就是 6」，
// 不是位值。改成按个位铺：0–9 每个都出现，十位轮换三个值
const place = [];
for (let ones = 0; ones <= 9; ones++) {
  for (const shift of [0, 3, 6]) {
    const tens = ((ones + shift) % 9) + 1;
    const n = tens * 10 + ones;
    if (!place.some((p) => p.value === n)) {
      place.push({ id: `place-${n}`, category: 'place', value: n, tens, ones });
    }
  }
}

// 情境：加减各挑四十道，减法的后一半换成「比多」的问法
const plus = pool.filter((p) => p.op === '+').slice(0, 40);
const minus = pool.filter((p) => p.op === '-').slice(0, 40);
const storyPool = [
  ...plus.map((p, i) => ({ ...p, id: `story-a${i}`, category: 'story', text: story('+', p.a, p.b) })),
  ...minus.slice(0, 20).map((p, i) => ({ ...p, id: `story-s${i}`, category: 'story', text: story('-', p.a, p.b) })),
  // 比较类只能挂在 a > b 的算上式上：反过来说「比…多」就跟算式对不上了
  ...minus
    .slice(20, 40)
    .filter((p) => p.a > p.b)
    .map((p, i) => ({ ...p, id: `story-c${i}`, category: 'story', text: compare(p.a, p.b) })),
];

const all = {
  problems: [...pool, ...storyPool],
  place,
};

// 去重：同一道算式在多个类别里出现时只留一条
const seen = new Set();
all.problems = all.problems.filter((p) => {
  const key = `${p.category}|${p.a}${p.op}${p.b}`;
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

writeFileSync('src/learn/data/mathPool.json', JSON.stringify(all, null, 0) + '\n');

const count = {};
for (const p of all.problems) count[p.category] = (count[p.category] ?? 0) + 1;
console.log('题', all.problems.length, count, '| 位值', place.length);
console.log('样例：', all.problems.filter((p) => p.category === 'carry20').slice(0, 3).map((p) => `${p.a}+${p.b}=${p.answer} steps=${p.steps}`).join(' '));
console.log('情境样例：', all.problems.filter((p) => p.category === 'story').slice(0, 3).map((p) => p.text).join(' / '));
