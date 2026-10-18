import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Button } from '@/components/common/Button';
import {
  buildBackupText,
  copyBackupText,
  downloadExport,
  parseImport,
} from '@/storage/exportImport';
import type { Progress } from '@/types';

type Props = {
  progress: Progress;
  onImport: (progress: Progress) => void;
  onReset: () => void;
};

export function DataSection({ progress, onImport, onReset }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [manualText, setManualText] = useState('');
  const [shareMessage, setShareMessage] = useState('');

  async function handleCopy() {
    const ok = await copyBackupText(progress);
    if (ok) {
      setManualText('');
      setMessage('备份文本已复制，粘贴到备忘录即可。');
    } else {
      setManualText(buildBackupText(progress));
      setMessage('自动复制失败，请手动全选下面的文本复制。');
    }
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const result = parseImport(text);
    if (!result.ok) {
      setMessage(result.error);
      return;
    }
    if (!window.confirm('导入会覆盖当前进度，确定吗？')) {
      return;
    }
    onImport(result.progress);
    setMessage('导入完成，进度已恢复。');
    event.target.value = '';
  }

  function handleReset() {
    const input = window.prompt(
      '重置会清空完成记录。请输入“重置”两个字确认。'
    );
    if (input?.trim() !== '重置') return;
    onReset();
  }

  async function handleShare() {
    const url = window.location.origin;
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage(
        '链接已复制。朋友打开会有同样的内容，但看不到你们的进度。'
      );
    } catch {
      setShareMessage(`请手动复制：${url}`);
    }
  }

  return (
    <section className="parent-card">
      <h2 className="parent-card__title">数据</h2>
      <div className="button-row">
        <Button variant="secondary" onClick={() => downloadExport(progress)}>
          导出备份
        </Button>
        <Button
          variant="secondary"
          onClick={() => fileRef.current?.click()}
        >
          导入备份
        </Button>
        <Button variant="secondary" onClick={handleCopy}>
          复制备份文本
        </Button>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json"
        hidden
        onChange={handleFile}
      />
      {message && <p className="note">{message}</p>}
      {manualText && (
        <textarea
          className="backup-text"
          readOnly
          rows={6}
          value={manualText}
        />
      )}
      <Button variant="ghost" onClick={handleReset}>
        重置进度
      </Button>

      <div className="share-block">
        <h3 className="parent-card__title">分享</h3>
        <p className="note">
          把网址发给朋友，朋友打开会有同样的内容，但看不到你们的进度。
        </p>
        <Button variant="secondary" onClick={handleShare}>
          复制分享链接
        </Button>
        {shareMessage && <p className="note">{shareMessage}</p>}
      </div>
    </section>
  );
}
