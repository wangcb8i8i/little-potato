import { useState } from 'react';
import { Button } from '@/components/common/Button';

type Props = {
  onPass: () => void;
  onBack: () => void;
};

export function ParentGate({ onPass, onBack }: Props) {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);

  function submit() {
    if (answer.trim() === '7') {
      onPass();
      return;
    }
    setError(true);
  }

  return (
    <div className="screen">
      <h1 className="headline">家长入口</h1>
      <p className="subhead">请回答：3 + 4 = ?</p>
      <input
        className="text-input"
        type="number"
        inputMode="numeric"
        value={answer}
        placeholder="输入答案"
        onChange={(event) => {
          setAnswer(event.target.value);
          setError(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') submit();
        }}
      />
      {error && <p className="note">再试一次。</p>}
      <Button onClick={submit}>进入</Button>
      <Button variant="ghost" onClick={onBack}>
        返回首页
      </Button>
    </div>
  );
}
