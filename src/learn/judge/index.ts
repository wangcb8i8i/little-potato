/**
 * 五种交互原语的判定。全部是纯函数：给定孩子交出的东西，返回对错。
 *
 * 为什么这样分：题库里每一道题都是「把东西放到该在的地方」，
 * 不是「从四个候选里挑一个」。判定只认孩子交出的那一份答案，
 * 不看界面上还剩几个选项——所以这里没有任何「选项下标」的概念。
 *
 * 不依赖 UI、不依赖题库、不依赖 React。任何一科任何一关都走这五个函数。
 */

export type Verdict = { ok: boolean; reason?: string };

const ok = (): Verdict => ({ ok: true });
const no = (reason: string): Verdict => ({ ok: false, reason });

export type Value = string | number;
export type Filled = readonly Value[];

/**
 * 指：在场地里找到并站上去。候选是整个场上那一批，不是一个四选一。
 */
export function judgePick(picked: string, expected: string): Verdict {
  return picked === expected ? ok() : no(`${picked} 不是 ${expected}`);
}

/**
 * 填：把值填进空位。accepts 给出所有可接受的解——开放题（造算式）用得上多解，
 * 顺序题用得上等价写法。
 */
export function judgeFill(filled: Filled, accepts: readonly Filled[]): Verdict {
  const hit = accepts.some(
    (answer) => answer.length === filled.length && answer.every((v, i) => String(v) === String(filled[i])),
  );
  return hit ? ok() : no(`填的是 ${filled.join(' ')}`);
}

/**
 * 接：两半（或三块）合成一个。
 * 拼读（b + a → ba）与组字（日 + 月 → 明）共用：都是「块与块相撞」。
 * 顺序有意义：日月是明，月日不成字。
 *
 * resolve 决定「撞出来是什么」：拼音是直接拼接，组字要查组字表（日+月→明）。
 * 拼不成字时 resolve 返回空串，判定就是不过——这就是负例的判法。
 */
export function judgeConnect(
  parts: readonly string[],
  expected: string,
  resolve: (parts: readonly string[]) => string | undefined = (p) => p.join(''),
): Verdict {
  const made = resolve(parts) ?? '';
  if (!made) return no(`${parts.join('+')} 拼不成字`);
  const joined = normalize(made);
  const target = normalize(expected);
  return joined === target ? ok() : no(`${parts.join('+')} 拼成 ${joined}`);
}

/** j/q/x/y 后面的 ü 写作 u；比较前统一，免得孩子拼对却判错 */
function normalize(text: string): string {
  return text.replace(/^([jqxy])ü/, '$1u').replace(/v/g, 'ü');
}

/**
 * 拖：把一个块拖到位置上（归类、加偏旁、拆数）。
 * 一次可拖多块，比的是整张摆放表。
 */
export function judgeDrag(placed: Readonly<Record<string, string>>, expected: Readonly<Record<string, string>>): Verdict {
  const blocks = Object.keys(expected);
  const stray = Object.keys(placed).filter((block) => !(block in expected));
  if (stray.length) return no(`多放了 ${stray.join('、')}`);
  const wrong = blocks.filter((block) => placed[block] !== expected[block]);
  return wrong.length ? no(`${wrong.join('、')} 放错了位置`) : ok();
}

/**
 * 选一组：把认为「都属于」的全部点出来（归族用）。
 * 少点一个、多点一个都算错——这才是「知道」，而不是「碰对了一个」。
 */
export function judgeSet(picked: readonly string[], expected: readonly string[]): Verdict {
  const want = new Set(expected);
  const got = new Set(picked);
  const missing = [...want].filter((v) => !got.has(v));
  const extra = [...got].filter((v) => !want.has(v));
  if (missing.length || extra.length) {
    return no(`${missing.length ? `少了 ${missing.join('、')}` : ''}${extra.length ? ` 多了 ${extra.join('、')}` : ''}`.trim());
  }
  return ok();
}

/**
 * 排：把 3–4 个东西排成一条顺序（大小、先后、拼读步骤）。
 */
export function judgeOrder(given: readonly string[], expected: readonly string[]): Verdict {
  if (given.length !== expected.length) return no(`排了 ${given.length} 个，应该 ${expected.length} 个`);
  const wrong = given.findIndex((v, i) => v !== expected[i]);
  return wrong < 0 ? ok() : no(`第 ${wrong + 1} 个位置不对`);
}

/**
 * 读：出声题无法自动判，判定权在家长。这里只把「家长点了什么」翻译成判定，
 * 为的是让五类题在数据里长得一样，而不是为了假装能自动判。
 */
export function judgeReadbyAdult(adultSaid: 'right' | 'again'): Verdict {
  return adultSaid === 'right' ? ok() : no('家长点了再读一次');
}
