import { useState } from 'react';
import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { speak } from '@/speech/tts';

type Props = {
  initialName: string;
  muted: boolean;
  voiceUri: string | null;
  rate: number;
  onComplete: (name: string) => void;
};

export function ParentSetup({
  initialName,
  muted,
  voiceUri,
  rate,
  onComplete,
}: Props) {
  const [name, setName] = useState(initialName);
  const safeName = name.trim() || '小勇士';

  return (
    <div className="screen">
      <Buddy mood="neutral" size={140} />
      <h1 className="headline">这是给家长的一分钟设置</h1>
      <label className="field-label" htmlFor="child-name">
        孩子怎么称呼？
      </label>
      <input
        id="child-name"
        className="text-input"
        value={name}
        maxLength={12}
        placeholder="小勇士"
        onChange={(event) => setName(event.target.value)}
      />
      <Button
        variant="secondary"
        onClick={() => speak(`你好，${safeName}。`, { muted, voiceUri, rate })}
      >
        试听语音
      </Button>
      <p className="note">进度只存在这台设备上。以后可在家长页导出备份。</p>
      <Button onClick={() => onComplete(safeName)}>开始</Button>
    </div>
  );
}
