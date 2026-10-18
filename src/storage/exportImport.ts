import type { ExportFile, Progress } from '@/types';
import { normalizeProgress, todayKey } from './progress';

export function buildExportFile(progress: Progress): ExportFile {
  return {
    app: 'child-learning',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    progress,
  };
}

export function downloadExport(progress: Progress): void {
  const file = buildExportFile(progress);
  const blob = new Blob([JSON.stringify(file, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `小勇士-备份-${todayKey()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export type ImportResult =
  | { ok: true; progress: Progress }
  | { ok: false; error: string };

export function parseImport(text: string): ImportResult {
  try {
    const raw = JSON.parse(text) as {
      app?: unknown;
      schemaVersion?: unknown;
      progress?: unknown;
    };
    if (raw.app !== 'child-learning') {
      return { ok: false, error: '这不是本应用的备份。' };
    }
    if (raw.schemaVersion !== 1 && raw.schemaVersion !== 2) {
      return { ok: false, error: '备份版本不匹配。' };
    }
    return { ok: true, progress: normalizeProgress(raw.progress) };
  } catch {
    return { ok: false, error: '文件内容无法读取。' };
  }
}

export function buildBackupText(progress: Progress): string {
  return JSON.stringify(buildExportFile(progress), null, 2);
}

export async function copyBackupText(progress: Progress): Promise<boolean> {
  const text = buildBackupText(progress);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
