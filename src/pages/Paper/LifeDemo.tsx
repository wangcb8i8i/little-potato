/**
 * 原型：花园的生命周期模拟器，`?life`。
 *
 * 每按一下就是把时间推一天，或者塞进一个事件。右侧那张表是全部状态与触发条件，
 * 哪个状态第一次出现，就在那一行记下"第几天、因为什么"。
 * 左边是花园，下面是日志。目的不是好看，是**把每种状态的触发时机摆到台面上**。
 */
import { useMemo, useState } from 'react';
import { Bush, Plant, type Leaf, type LeafState } from '@/pages/Paper/PaperFlow';
import '@/pages/Paper/paper.css';
import './life.css';

type State = {
  day: number;
  leaves: Leaf[];
  /** 连着来了几天 */
  streak: number;
  /** 连着几天没来 */
  away: number;
  /** 一关是否已成型 */
  formed: boolean;
  /** 缓冲带还剩几天 */
  grace: number;
  /** 已经退回过一次 */
  regressed: boolean;
  animals: string[];
  /** 该关已稳的比例（0–1），到 0.8 成型 */
  mastery: number;
  /** 某一科是否全稳（按钮演示） */
  bankDone: boolean;
  /** 首次触发记录：状态键 → 第几天 + 原因 */
  seen: Record<string, string>;
  log: { day: number; text: string }[];
};

const fresh = (): State => ({
  day: 1,
  leaves: Array.from({ length: 12 }, (_, i): Leaf => ({ state: i < 3 ? 'deep' : 'empty', fate: 'keep' })),
  streak: 0,
  away: 0,
  formed: false,
  grace: 0,
  regressed: false,
  animals: [],
  mastery: 0.34,
  bankDone: false,
  seen: {},
  log: [{ day: 1, text: '开局：3 片深绿（上次就记住了），其余空着' }],
});

/** 记一次首次触发。只在第一次写，后面不覆盖 */
function mark(s: State, key: string, why: string) {
  if (!s.seen[key]) s.seen[key] = `第 ${s.day} 天 · ${why}`;
}

/**
 * 每推进一步都检查派生状态：缓冲带、退回、换季。
 *
 * `recovered` 必须是「这一趟真的来了、而且答对了」——
 * 拿"还有几片活叶"当补回条件，缓冲带会自己解除，因为那些叶子本来就没被动过。
 */
function check(next: State, recovered = false): State {
  const dry = next.leaves.filter((l) => l.state === 'dry').length;

  if (next.formed && dry >= 2 && next.grace === 0 && !next.regressed) {
    next.grace = 5;
    mark(next, 'grace', '成型之后黄叶到 2 片');
    next.log.unshift({ day: next.day, text: '进缓冲带：叶尖发黄，株还没退。5 天内补回来就没事' });
    return next;
  }

  if (next.grace > 0) {
    if (recovered && dry === 0) {
      next.grace = 0;
      next.log.unshift({ day: next.day, text: '补回来了，缓冲带解除' });
    } else {
      next.grace -= 1;
      if (next.grace === 0 && !next.regressed) {
        next.formed = false;
        next.regressed = true;
        mark(next, 'regressed', '缓冲带 5 天没补救');
        next.log.unshift({ day: next.day, text: '退回一档：株又变回苗。兽照样在' });
      }
    }
  }

  if (next.day % 7 === 0) mark(next, 'season', '每 7 天换一次');
  return next;
}

function study(s: State, correct: boolean): State {
  const n: State = { ...s, leaves: s.leaves.map((l) => ({ ...l })), log: [...s.log], seen: { ...s.seen } };

  // ① 先把上一次长的浅叶结算掉——这就是「隔天还记得」的那一刻
  let settledDeep = 0;
  let settledDead = 0;
  n.leaves = n.leaves.map((l) => {
    if (l.state !== 'new') return l;
    if (correct) {
      settledDeep++;
      return { ...l, state: 'deep' };
    }
    settledDead++;
    return { ...l, state: 'dead' };
  });
  if (settledDeep) mark(n, 'deep', '隔天再来，答对了');
  if (settledDead) mark(n, 'dead', '隔天再来，答错了');

  // ② 今天教新的：一片空位变浅绿
  const at = n.leaves.findIndex((l) => l.state === 'empty');
  if (at >= 0 && correct) {
    n.leaves[at] = { state: 'new', fate: 'keep' };
    mark(n, 'new', '今天答对，长出一片浅绿');
  }

  n.day += 1;
  n.streak += 1;
  n.away = 0;
  n.mastery = Math.min(1, n.mastery + (correct ? 0.045 : 0.01));
  n.log.unshift({
    day: n.day,
    text: correct
      ? `来了，答对：${settledDeep ? `${settledDeep} 片浅叶变深，` : ''}${at >= 0 ? '又长出 1 片新叶' : '没有空位了'}`
      : `来了，答错：${settledDead} 片浅叶蔫掉，这一趟也清了`,
  });

  // ③ 连来 7 天 → 第一只兽
  if (n.streak >= 7 && !n.animals.includes('snail')) {
    n.animals = [...n.animals, 'snail'];
    mark(n, 'snail', `连着来了 ${n.streak} 天`);
    n.log.unshift({ day: n.day, text: '蜗牛住下了 —— 它奖励的是「回来」，不是「做对」' });
  }

  return check(n, correct);
}

function away(s: State, days = 1): State {
  const n: State = { ...s, leaves: s.leaves.map((l) => ({ ...l })), log: [...s.log], seen: { ...s.seen } };

  for (let k = 0; k < days; k++) {
    n.day += 1;
    n.away += 1;
    n.streak = 0;
    // 浅叶没人确认，今晚就蔫了
    n.leaves = n.leaves.map((l) => (l.state === 'new' ? { ...l, state: 'dead' } : l));
    // 深叶每多隔一天就"旧"一点，第 3 天开始发黄
    n.leaves = n.leaves.map((l, i) =>
      l.state === 'deep' && n.away >= 3 && i % 3 === 0 ? { ...l, state: 'dry' } : l,
    );

    if (n.away === 3) {
      mark(n, 'away', '连续 3 天没来');
      mark(n, 'dry', '深绿叶 3 天没复习，叶尖发黄');
      n.log.unshift({ day: n.day, text: '3 天没来：几片深叶开始发黄' });
    }
    if (n.away === 4) {
      mark(n, 'wilt', '连续 4 天没来');
      n.log.unshift({ day: n.day, text: '打蔫：叶子垂下来，但它还在' });
    }
    if (n.away === 8) {
      mark(n, 'shed', '连续 8 天没来');
      n.log.unshift({ day: n.day, text: '落叶：掉一片在土上' });
    }
    if (n.away === 14) {
      mark(n, 'bare', '连续 14 天没来（地板）');
      // 14 天不复习：什么都不剩，只剩杆和土。兽照样在
      n.leaves = n.leaves.map((l) => ({ ...l, state: 'empty' }));
      n.log.unshift({ day: n.day, text: '光秃：只剩杆和土。兽没走' });
    }
  }
  return check(n);
}

function formLevel(s: State): State {
  const n: State = { ...s, log: [...s.log], seen: { ...s.seen } };
  n.mastery = Math.max(n.mastery, 0.8);
  if (!n.formed) {
    n.formed = true;
    mark(n, 'formed', '这一关跨过八成已稳');
    n.log.unshift({ day: n.day, text: '这一株成型了：从苗变成株' });
  }
  return check(n);
}

function addAnimal(s: State): State {
  const n: State = { ...s, animals: [...s.animals], log: [...s.log], seen: { ...s.seen } };
  n.animals.push(n.bankDone ? 'hedgehog' : 'bird');
  n.bankDone = true;
  mark(n, 'animal', '一科全稳');
  n.log.unshift({ day: n.day, text: '一科全稳，又来一只 —— 兽一旦来了就不走' });
  return check(n);
}

/* ---------------------------------------------------------------- 状态表 */

const ROWS: { key: string; name: string; when: string; group: string }[] = [
  { key: 'new', name: '叶 · 浅绿', when: '今天答对，当场长出来（还没兑现）', group: '叶' },
  { key: 'deep', name: '叶 · 深绿', when: '隔天再来，还记得 → 兑现', group: '叶' },
  { key: 'dead', name: '叶 · 蔫掉', when: '隔天来了却答错；或当天没来', group: '叶' },
  { key: 'dry', name: '叶 · 发黄', when: '深绿叶 3 天没复习', group: '叶' },
  { key: 'formed', name: '株 · 成型', when: '这一关跨过八成已稳', group: '株' },
  { key: 'grace', name: '株 · 缓冲带', when: '成型后黄叶到 2 片，给 5 天', group: '株' },
  { key: 'regressed', name: '株 · 退回一档', when: '缓冲带 5 天没补回来', group: '株' },
  { key: 'snail', name: '兽 · 蜗牛', when: '连着来 7 天', group: '兽' },
  { key: 'animal', name: '兽 · 再来一只', when: '某一科全部已稳', group: '兽' },
  { key: 'away', name: '断档 · 开始', when: '连续 3 天没来', group: '断档' },
  { key: 'wilt', name: '断档 · 打蔫', when: '连续 4 天没来', group: '断档' },
  { key: 'shed', name: '断档 · 落叶', when: '连续 8 天没来', group: '断档' },
  { key: 'bare', name: '断档 · 光秃', when: '连续 14 天没来（地板，它还在）', group: '断档' },
  { key: 'season', name: '季 · 换一次', when: '每 7 天', group: '季' },
];

const GROUPS = ['叶', '株', '兽', '断档', '季'];

export function LifeDemo() {
  const [s, setS] = useState<State>(fresh);

  const stats = useMemo(() => {
    const c: Record<LeafState, number> = { empty: 0, new: 0, deep: 0, dry: 0, dead: 0 };
    for (const l of s.leaves) c[l.state]++;
    return c;
  }, [s.leaves]);

  const pose = s.away >= 14 ? 'bare' : s.away >= 8 ? 'shed' : s.away >= 4 ? 'wilt' : 'ok';

  return (
    <div className="pc lf-page">
      <div className="lf-head">
        <div>
          <b>第 {s.day} 天</b>
          <span>连着来了 {s.streak} 天</span>
          <span>连着没来 {s.away} 天</span>
          <span>这一关已稳 {Math.round(s.mastery * 100)}%</span>
        </div>
        <div className="lf-btns">
          <button type="button" className="pc-btn" onClick={() => setS(study(s, true))}>
            今天做题 · 答对
          </button>
          <button type="button" className="pc-btn" onClick={() => setS(study(s, false))}>
            今天做题 · 答错
          </button>
          <button type="button" className="pc-btn" onClick={() => setS(away(s, 1))}>
            今天没来
          </button>
          <button type="button" className="pc-btn" onClick={() => setS(away(s, 3))}>
            跳过 3 天
          </button>
          <button type="button" className="pc-btn" onClick={() => setS(formLevel(s))}>
            这一关全稳
          </button>
          <button type="button" className="pc-btn" onClick={() => setS(addAnimal(s))}>
            某一科全稳
          </button>
          <button type="button" className="pc-btn" onClick={() => setS(fresh())}>
            重置
          </button>
        </div>
      </div>

      <div className="lf-body">
        <div className="lf-stage">
          <div className={`lf-plant lf-plant--${pose}`}>
            <Plant leaves={s.leaves} />
          </div>
          <div className="lf-animals">
            {s.animals.length === 0 ? (
              <span className="lf-animal lf-animal--none">还没有兽</span>
            ) : (
              s.animals.map((a, i) => (
                <span key={i} className="lf-animal">
                  {a === 'snail' ? '🐌' : a === 'bird' ? '🐦' : '🦔'}
                </span>
              ))
            )}
          </div>
          <div className="lf-tally">
            <span>
              深绿 {stats.deep} · 浅绿 {stats.new} · 黄 {stats.dry} · 蔫 {stats.dead}
            </span>
            {s.formed && <b className="lf-badge">已成型</b>}
            {s.grace > 0 && <b className="lf-badge lf-badge--warn">缓冲带 {s.grace} 天</b>}
          </div>
          <svg className="lf-bush" viewBox="0 0 240 240" aria-hidden>
            <Bush variant={s.away >= 4 ? 2 : s.away >= 1 ? 1 : 0} />
          </svg>
        </div>

        <div className="lf-table">
          {GROUPS.map((g) => (
            <div key={g} className="lf-group">
              <h4>{g}</h4>
              {ROWS.filter((r) => r.group === g).map((r) => (
                <div key={r.key} className={`lf-row ${s.seen[r.key] ? 'is-live' : ''}`}>
                  <span className="lf-row__name">{r.name}</span>
                  <span className="lf-row__when">{r.when}</span>
                  <span className="lf-row__seen">{s.seen[r.key] ?? '未触发'}</span>
                </div>
              ))}
            </div>
          ))}
        </div>

        <ul className="lf-log">
          {s.log.slice(0, 12).map((l, i) => (
            <li key={i}>
              <b>第 {l.day} 天</b>
              {l.text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
