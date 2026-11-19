/**
 * 花园账本的落地。只有三样东西在这里：结算标记、兽、每天有没有来过。
 *
 * 为什么这些必须存：`settle` 靠 `lastSettled` 判断"今天结过没有"，
 * 靠它把日期回拨当成同一天；兽要永久；`opens` 是"主动打开"唯一能取到的数。
 * 其余一切（叶、株、姿态）都从 `Book` 现算，不落第二份账。
 */
import { dayKey } from './progress.ts';
import { settle, type Ledger } from './garden.ts';
import type { Book } from './progress.ts';

const KEY = 'potato.garden.v1';

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    // 隐私模式：记不下来也不能让花园崩掉
    return null;
  }
}

export function loadLedger(): Ledger {
  const raw = store()?.getItem(KEY);
  if (!raw) return { lastSettled: '', awayDays: 0, animals: [], opens: [] };
  try {
    const parsed = JSON.parse(raw) as Ledger;
    return {
      lastSettled: typeof parsed.lastSettled === 'string' ? parsed.lastSettled : '',
      awayDays: Number.isFinite(parsed.awayDays) ? parsed.awayDays : 0,
      animals: Array.isArray(parsed.animals) ? parsed.animals : [],
      opens: Array.isArray(parsed.opens) ? parsed.opens : [],
    };
  } catch {
    // 坏存档就当没有：宁可重来，不要把半本账写进去
    return { lastSettled: '', awayDays: 0, animals: [], opens: [] };
  }
}

export function saveLedger(ledger: Ledger): void {
  try {
    store()?.setItem(KEY, JSON.stringify(ledger));
  } catch {
    // 存不进去就算了，进度账本比它重要
  }
}

/**
 * 打开 app 时调一次：结算今天，并把"来过"记下来。
 * 调多次没有副作用——同一天只会结一次（`settle` 自己保证）。
 */
export function settleToday(book: Book, today: string = dayKey()): Ledger {
  const before = loadLedger();
  const after = settle(before, book, today);
  if (after !== before) saveLedger(after);
  return after;
}
