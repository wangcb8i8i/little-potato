import { useEffect } from 'react';
import { Buddy } from '@/components/Buddy/Buddy';
import { Button } from '@/components/common/Button';
import { speak } from '@/speech/tts';

type Props = {
  name: string;
  muted: boolean;
  voiceUri: string | null;
  rate: number;
  onComplete: () => void;
};

export function ChildDemo({
  name,
  muted,
  voiceUri,
  rate,
  onComplete,
}: Props) {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      speak('点一下这里，我们就出发。', { muted, voiceUri, rate });
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [muted, voiceUri, rate]);

  return (
    <div className="screen">
      <Buddy mood="happy" size={150} />
      <p className="subhead">你好，{name}。我是你的小勇士伙伴。</p>
      <p className="subhead">点一下这里，我们就出发。</p>
      <Button className="pulse" onClick={onComplete}>
        出发
      </Button>
    </div>
  );
}
