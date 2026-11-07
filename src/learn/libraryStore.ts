/**
 * 学习库的存档：一整本书（每个字/音节的状态 + 待回炉 + 各关最近进入时间）。
 *
 * 键名不带版本号：旧链路的 `child-learning.learn.v3` 是另一套数据，两者互不读写。
 */
import { EMPTY_BOOK, type Book } from './progress';

const KEY = 'child-learning.library';

/** 读存档。存档是孩子攒了几个月的成果，任何一格读不动就整本退回空，不要写出半本坏书 */
export function loadBook(): Book {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_BOOK;
    const parsed = JSON.parse(raw) as Partial<Book>;
    return {
      units: parsed.units && typeof parsed.units === 'object' ? parsed.units : {},
      retry: Array.isArray(parsed.retry) ? parsed.retry : [],
      enteredAt: parsed.enteredAt && typeof parsed.enteredAt === 'object' ? parsed.enteredAt : {},
      visits: parsed.visits && typeof parsed.visits === 'object' ? parsed.visits : {},
    };
  } catch {
    return EMPTY_BOOK;
  }
}

export function saveBook(book: Book): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(book));
  } catch {
    // 隐私模式下写不进去：这一趟照样能做完，只是下次不记得
  }
}

export function clearBook(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // 同上
  }
}
