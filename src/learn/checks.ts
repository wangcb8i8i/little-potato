import { content } from './content';
import { rngFor } from './quiz';
import type { CheckItem } from './types';

export type CheckNodeId = 0 | 1 | 2 | 3;

export const CHECK_NODES: {
  id: CheckNodeId;
  at: number;
  title: string;
  detail: string;
}[] = [
  { id: 0, at: 0, title: '摸底', detail: '抽样 12 个字、10 组音节、10 道 10 以内加减，把起点记成数字' },
  { id: 1, at: 28, title: '拼音抽检', detail: '12 组字母，听孩子自己拼出来' },
  { id: 2, at: 56, title: '识字 + 口算', detail: '20 个学过的字读音 + 10 道 20 以内进退位' },
  { id: 3, at: 71, title: '总验收', detail: '20 个字 + 10 道口算 + 10 组音节' },
];

function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function charItems(node: CheckNodeId, learnedBy: number, count: number, rng: () => number): CheckItem[] {
  const learned = new Set(
    content.schedule
      .filter((row) => row.n <= learnedBy)
      .flatMap((row) => [...row.newGroups, ...row.reviews])
      .flatMap((id) => content.groups.find((g) => g.id === id)?.chars ?? []),
  );
  const pool = node === 0 ? content.chars.map((c) => c.ch) : [...learned];
  const picked = shuffle(pool.length ? pool : content.chars.map((c) => c.ch), rng).slice(0, count);
  return picked.map((ch, i) => ({
    id: `c${node}-${i}`,
    kind: 'char',
    prompt: ch,
    hint: '让孩子读出这个字；读不出就点「再练」',
  }));
}

function syllableItems(node: CheckNodeId, learnedBy: number, count: number, rng: () => number): CheckItem[] {
  const stations = content.stations.filter((station) => {
    const index = content.stations.indexOf(station);
    return node === 0 ? index < 9 : index < 20;
  });
  const pool = stations
    .flatMap((station) => station.syllables)
    .filter((s) => (node === 0 ? s.parts.includes('+') : true));
  const picked = shuffle(pool, rng).slice(0, count);
  void learnedBy;
  return picked.map((s, i) => ({
    id: `s${node}-${i}`,
    kind: 'syllable',
    prompt: s.parts,
    hint: `让孩子拼出来（读作 ${s.display}）`,
  }));
}

function mathItems(node: CheckNodeId, count: number, rng: () => number): CheckItem[] {
  const items: CheckItem[] = [];
  for (let i = 0; i < count; i++) {
    let a: number;
    let b: number;
    let op: '+' | '-';
    if (node === 0) {
      op = rng() < 0.5 ? '+' : '-';
      if (op === '+') {
        a = 1 + Math.floor(rng() * 8);
        b = 1 + Math.floor(rng() * (10 - a));
      } else {
        a = 3 + Math.floor(rng() * 8);
        b = 1 + Math.floor(rng() * a);
      }
    } else {
      // 进位加 / 退位减，各半
      if (rng() < 0.5) {
        op = '+';
        a = 6 + Math.floor(rng() * 4);
        b = 11 - a + Math.floor(rng() * (19 - (11 - a)));
        b = Math.min(b, 9);
      } else {
        op = '-';
        a = 11 + Math.floor(rng() * 8);
        b = (a % 10) + 1 + Math.floor(rng() * (9 - (a % 10)));
      }
    }
    items.push({
      id: `m${node}-${i}`,
      kind: 'math',
      prompt: `${a} ${op === '+' ? '+' : '−'} ${b} = ?`,
      hint: '念给孩子听，让他口算；不数手指、不算错就点「过」',
    });
  }
  return items;
}

/** 同一节点的题固定不变，便于两次结果对比 */
export function buildCheck(node: CheckNodeId, learnedBy: number): CheckItem[] {
  const rng = rngFor(node * 7919 + 13);
  if (node === 0) return [...charItems(0, 0, 12, rng), ...syllableItems(0, 0, 10, rng), ...mathItems(0, 10, rng)];
  if (node === 1) return [...syllableItems(1, learnedBy, 12, rng)];
  if (node === 2) return [...charItems(2, learnedBy, 20, rng), ...mathItems(2, 10, rng)];
  return [
    ...charItems(3, learnedBy, 20, rng),
    ...syllableItems(3, learnedBy, 10, rng),
    ...mathItems(3, 10, rng),
  ];
}
