import { todayKey, type SessionRecord } from './state';

function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

function dayKey(date: Date): string {
  return todayKey(date);
}

function shiftDay(key: string, delta: number): string {
  const date = parseDay(key);
  date.setDate(date.getDate() + delta);
  return dayKey(date);
}

export type Streak = {
  days: Set<string>;
  /** 连续到今天的天数；今天还没做就从昨天往前数 */
  current: number;
  longest: number;
  /** 完整做完的次数（中途退出不算） */
  totalSessions: number;
};

export function streakOf(history: SessionRecord[]): Streak {
  // 只算完整做完的那次：中途退出不计入格子、连续与完成次数，三个地方同口径
  const done = history.filter((h) => !h.partial);
  const days = new Set(done.map((h) => h.date));
  const today = todayKey();

  let cursor = days.has(today) ? today : shiftDay(today, -1);
  let current = 0;
  while (days.has(cursor)) {
    current += 1;
    cursor = shiftDay(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of [...days].sort()) {
    run = prev && shiftDay(prev, 1) === key ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = key;
  }

  return { days, current, longest: Math.max(longest, current), totalSessions: done.length };
}

export type DayCell = { key: string; done: boolean; isToday: boolean };

/** 最近 count 天（含今天），按时间正序 */
export function recentDays(days: Set<string>, count = 28): DayCell[] {
  const today = todayKey();
  const cells: DayCell[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const key = shiftDay(today, -i);
    cells.push({ key, done: days.has(key), isToday: key === today });
  }
  return cells;
}
