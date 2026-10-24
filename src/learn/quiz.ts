import { charByChar, content, displaySyllable, phaseFor, sessionAt, stationById, stationsIntroducedBy } from './content';
import { charIcons } from './icons';
import type { CharEntry, Question, Station, Syllable } from './types';

const TONE_STATIONS = new Set(['s01', 's02', 's18']);

export function rngFor(seed: number): () => number {
  let a = seed * 2654435761;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function sample<T>(items: T[], k: number, rng: () => number): T[] {
  return shuffle(items, rng).slice(0, k);
}

/** 答错重来时重排选项：同一道题再来一次，不能靠「刚才点过的都不是」排除 */
export function reshuffleOptions<Q extends Exclude<Question, { kind: 'py-teach' } | { kind: 'char-teach' }>>(
  question: Q,
): Q {
  const options = question.options as unknown[];
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...question,
    options: order.map((i) => options[i]),
    answer: order.indexOf(question.answer),
  } as Q;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967296;
}

/** 识字选项：同组 → 同课 → 全局，凑满 4 个 */
function charOptions(target: CharEntry, needIcon: boolean, rng: () => number): string[] {
  const ok = (ch: string) => (needIcon ? Boolean(charIcons[ch]) : true);
  const chosen = new Set([target.ch]);
  const result = [target.ch];

  const pools: string[][] = [
    content.groups.filter((g) => g.chars.includes(target.ch)).flatMap((g) => g.chars),
    content.chars.filter((c) => c.lesson === target.lesson).map((c) => c.ch),
    content.chars.map((c) => c.ch),
  ];

  for (const pool of pools) {
    const cands = shuffle(pool, rng).filter((ch) => !chosen.has(ch) && ok(ch));
    for (const ch of cands) {
      if (result.length >= 4) break;
      chosen.add(ch);
      result.push(ch);
    }
    if (result.length >= 4) break;
  }
  return result.length === 4 ? result : [];
}

function numberOptions(answer: number, rng: () => number): number[] {
  const set = new Set([answer]);
  const deltas = [1, -1, 2, -2, 3, -3, 4, -4];
  for (const d of shuffle(deltas, rng)) {
    if (set.size >= 4) break;
    const v = answer + d;
    if (v >= 0 && v <= 20) set.add(v);
  }
  const out = [...set];
  return shuffle(out, rng);
}

function mathQuestions(n: number, rng: () => number): Question[] {
  const phase = phaseFor(n);
  const node = content.arithmetic.nodes.find((item) => item.id === phase.id)!;
  const offset = (n - phase.start) * 6;
  const current = node.problems.slice(offset, offset + 6);

  const earlierIds = content.arithmetic.phases
    .filter((p) => p.end < phase.start)
    .map((p) => p.id);
  const earlier = content.arithmetic.nodes
    .filter((item) => earlierIds.includes(item.id))
    .flatMap((item) => item.problems);
  // 复习题优先取「当前节点的相反运算」：进位加那几段也要有减法，
  // 否则整次十题全是加法
  const currentOp = current[0]?.op;
  const opposite = earlier.filter((p) => p.op !== currentOp);
  const same = earlier.filter((p) => p.op === currentOp);
  const review = earlier.length
    ? [...sample(opposite, Math.min(4, opposite.length), rng), ...sample(same, Math.max(0, 4 - Math.min(4, opposite.length)), rng)]
    : [];
  const picks = shuffle([...current, ...review], rng);
  // 首个节点还没有旧题可抽；用本节点其它题补足 10 题
  while (picks.length < 10) {
    const pool = node.problems.filter((p) => !picks.includes(p));
    if (!pool.length) break;
    picks.push(sample(pool, 1, rng)[0]);
  }

  return picks.map((p, i) => {
    const options = numberOptions(p.answer, rng);
    return {
      kind: 'math',
      id: `m${n}-${i}`,
      block: 'math',
      a: p.a,
      op: p.op,
      b: p.b,
      ...(p.text ? { text: p.text } : {}),
      options,
      answer: options.indexOf(p.answer),
    } satisfies Question;
  });
}

function syllableQuestions(
  syllables: Syllable[],
  station: Station | null,
  seed: string,
  count: number,
  rng: () => number,
): Question[] {
  const picks = sample(syllables, Math.min(count, syllables.length), rng);
  const out: Question[] = [];
  const parts = [...new Set(syllables.map((s) => s.parts))];
  const displays = [...new Set(syllables.map((s) => s.display))];
  const wantTone = station ? TONE_STATIONS.has(station.id) : false;

  picks.forEach((syl, i) => {
    // 声调题：同一个音节的四个调号，听哪一个就选哪一个
    if (wantTone && i % 3 === 2) {
      const base = syl.speak.slice(0, -1);
      const toned = [1, 2, 3, 4].map((tone) => displaySyllable(`${base}${tone}`));
      if (toned.includes(syl.display)) {
        const options = shuffle(toned, rng);
        out.push({
          kind: 'py-tone',
          id: `${seed}-t${i}`,
          block: 'pinyin',
          speak: syl.speak,
          options,
          answer: options.indexOf(syl.display),
        });
        return;
      }
    }

    // 听音选形：声音在题面，字母在选项
    const wantForm = i % 2 === 0 && parts.length >= 4;
    if (wantForm) {
      const options = shuffle([syl.parts, ...sample(parts.filter((x) => x !== syl.parts), 3, rng)], rng);
      out.push({
        kind: 'py-form',
        id: `${seed}-f${i}`,
        block: 'pinyin',
        speak: syl.speak,
        options,
        answer: options.indexOf(syl.parts),
      });
      return;
    }
    if (displays.length < 4) return;
    const options = shuffle(
      [syl.display, ...sample(displays.filter((x) => x !== syl.display), 3, rng)],
      rng,
    );
    out.push({
      kind: 'py-pick',
      id: `${seed}-p${i}`,
      block: 'pinyin',
      speak: syl.speak,
      options,
      answer: options.indexOf(syl.display),
    });
  });

  return out;
}

/** 新站开头的示范卡：先看一遍、听一遍，不判对错。每个符号一张，取它的本音（一号字）；标调这类只有一个拼法的站，四个声调各一张 */
function teachCards(station: Station, seed: string): Question[] {
  const byParts = new Map<string, Syllable>();
  for (const syl of station.syllables) if (!byParts.has(syl.parts)) byParts.set(syl.parts, syl);
  const cards = byParts.size >= 2 ? [...byParts.values()] : station.syllables;
  return cards.slice(0, 4).map((syl, i) => ({
    kind: 'py-teach' as const,
    id: `${seed}-teach${i}`,
    block: 'pinyin' as const,
    parts: syl.parts,
    display: syl.display,
    speak: syl.speak,
  }));
}

/** 已学站里的两拼音节：补题与两拼混合共用，不会抽到还没学的 */
function learnedTwoPartPool(n: number): Syllable[] {
  return stationsIntroducedBy(n)
    .filter((s) => !TONE_STATIONS.has(s.id) && s.id !== 's19' && s.id !== 's20')
    .flatMap((s) => s.syllables.filter((x) => x.parts.includes('+')));
}

function pinyinQuestions(n: number, rng: () => number): Question[] {
  const row = sessionAt(n);
  const out: Question[] = [];

  if (row.py.kind === 'station') {
    if (row.py.newStation) {
      const st = stationById.get(row.py.newStation)!;
      out.push(...teachCards(st, `n${n}-new`));
      out.push(...syllableQuestions(st.syllables, st, `n${n}-new`, 5, rng));
    }
    if (row.py.reviewStation) {
      const st = stationById.get(row.py.reviewStation)!;
      out.push(...syllableQuestions(st.syllables, st, `n${n}-rev`, 3, rng));
    }
    // 第 21 次只有回顾站，用已学的两拼补足
    if (out.length < 8) {
      out.push(...syllableQuestions(learnedTwoPartPool(n), null, `n${n}-fill`, 8 - out.length, rng));
    }
    return out;
  }

  if (row.py.tier === 'two') {
    return syllableQuestions(learnedTwoPartPool(n), null, `n${n}-two`, 8, rng);
  }

  if (row.py.tier === 'triple') {
    const pool = stationsIntroducedBy(n)
      .filter((s) => s.id === 's19' || s.id === 's20' || s.id === 's15')
      .flatMap((s) => s.syllables);
    return syllableQuestions(pool, null, `n${n}-tri`, 8, rng);
  }

  // 陌生字拼读：音节取自已学字，只给字母不给字
  const learned = content.schedule
    .filter((r) => r.n < n)
    .flatMap((r) => r.newGroups)
    .flatMap((id) => content.groups.find((g) => g.id === id)?.chars ?? [])
    .map((ch) => charByChar.get(ch))
    .filter((c): c is CharEntry => Boolean(c));

  if (!learned.length) return out;
  const written = [...new Set(learned.map((c) => c.speak))];
  const picks = sample(learned, 8, rng);
  picks.forEach((c, i) => {
    const target = displaySyllable(c.speak);
    const others = sample(
      written.filter((x) => x !== c.speak).map((x) => displaySyllable(x)).filter((x) => x !== target),
      3,
      rng,
    );
    if (others.length < 3) return;
    const options = shuffle([target, ...others], rng);
    out.push({
      kind: 'py-pick',
      id: `n${n}-word${i}`,
      block: 'pinyin',
      speak: c.speak,
      options,
      answer: options.indexOf(target),
    });
  });
  return out;
}

/** 一个字的题：有图且抽中就先看图选义，否则听音认字 */
function charQuestionFor(ch: string, n: number, rng: () => number, id: string): Question | null {
  const entry = charByChar.get(ch);
  if (!entry) return null;
  const hasIcon = Boolean(charIcons[ch]);
  const wantIcon = hasIcon && hash(`${n}:${ch}`) > 0.34;

  if (wantIcon) {
    const opts = charOptions(entry, true, rng);
    if (opts.length === 4) {
      const ordered = shuffle(opts, rng);
      return {
        kind: 'char-icon',
        id,
        block: 'char',
        char: ch,
        options: ordered.map((c) => ({ ch: c, paths: charIcons[c] })),
        answer: ordered.indexOf(ch),
      };
    }
  }

  const opts = charOptions(entry, false, rng);
  if (opts.length !== 4) return null;
  const ordered = shuffle(opts, rng);
  return {
    kind: 'char-sound',
    id,
    block: 'char',
    char: ch,
    speak: entry.speak,
    options: ordered,
    answer: ordered.indexOf(ch),
  };
}

/** 一次课最多让几个错字抢复习位：多了就变成错题集中营，五岁的孩子会怕 */
const MISSED_PER_SESSION = 2;

function charQuestions(n: number, rng: () => number, missed: string[]): Question[] {
  const row = sessionAt(n);
  const used = new Set<string>([...row.newGroups, ...row.reviews]);
  const groupIds = [...row.newGroups, ...row.reviews];

  const charTotal = () =>
    groupIds.reduce((sum, id) => sum + (content.groups.find((g) => g.id === id)?.chars.length ?? 0), 0);

  // 组本身只有 2–4 字时，补一组已上过的组，保证每次识字至少 8 字
  if (charTotal() < 8) {
    for (const candidate of content.schedule.filter((r) => r.n < n).flatMap((r) => [...r.newGroups]).reverse()) {
      if (charTotal() >= 8) break;
      if (used.has(candidate)) continue;
      used.add(candidate);
      groupIds.push(candidate);
    }
  }

  const out: Question[] = [];
  /** 复习字在 out 里的位置：错字只能占这些位 */
  const reviewSlots: number[] = [];

  // 先看一遍：新字第一次露面不进考题，只看形、听音，不判分
  for (const gid of row.newGroups) {
    const group = content.groups.find((g) => g.id === gid);
    if (!group) continue;
    for (const ch of group.chars) {
      const entry = charByChar.get(ch);
      if (!entry) continue;
      out.push({
        kind: 'char-teach',
        id: `n${n}-ct-${ch}`,
        block: 'char',
        char: ch,
        speak: entry.speak,
        ...(charIcons[ch] ? { paths: charIcons[ch] } : {}),
      });
    }
  }

  for (const gid of groupIds) {
    const group = content.groups.find((g) => g.id === gid);
    if (!group) continue;
    const isReview = !row.newGroups.includes(gid);
    for (const ch of group.chars) {
      const question = charQuestionFor(ch, n, rng, `n${n}-${isReview ? 'rv' : 'nw'}-${ch}`);
      if (!question) continue;
      if (isReview) reviewSlots.push(out.length);
      out.push(question);
    }
  }

  // 错字挤进复习位：只换复习字，不碰当天的新字，也不多出题
  const asked = new Set(
    out.flatMap((q) => (q.kind === 'char-sound' || q.kind === 'char-icon' ? [q.char] : [])),
  );
  const todayNew = new Set(
    row.newGroups.flatMap((id) => content.groups.find((g) => g.id === id)?.chars ?? []),
  );
  let taken = 0;
  for (const ch of missed) {
    if (taken >= MISSED_PER_SESSION) break;
    if (asked.has(ch) || todayNew.has(ch)) continue;
    const slot = reviewSlots.pop();
    if (slot === undefined) break;
    const question = charQuestionFor(ch, n, rng, `n${n}-miss-${ch}`);
    if (!question) continue;
    out[slot] = question;
    asked.add(ch);
    taken += 1;
  }

  return out;
}

export function buildSession(n: number, missed: string[] = []): Question[] {
  const rng = rngFor(n);
  return [...mathQuestions(n, rng), ...pinyinQuestions(n, rng), ...charQuestions(n, rng, missed)];
}

export const BLOCK_LABEL: Record<string, string> = {
  math: '口算',
  pinyin: '拼音',
  char: '识字',
};
