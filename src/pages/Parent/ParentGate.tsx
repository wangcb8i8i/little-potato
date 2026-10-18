import { useState } from 'react';
import { Button } from '@/components/common/Button';

type Props = {
  onPass: () => void;
  onBack: () => void;
};

export function ParentGate({ onPass, onBack }: Props) {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);
  const [factors] = useState(() => {
    const pick = () => 6 + Math.floor(Math.random() * 4);
    return [pick(), pick()] as [number, number];
  });
  const expected = factors[0] * factors[1];

  function submit() {
    if (Number(answer) === expected) {
      onPass();
      return;
    }
    setError(true);
  }

  return (
    <div className="screen">
      <h1 className="headline">家长入口</h1>
      <p className="subhead">
        请回答：{factors[0]} × {factors[1]} = ?
      </p>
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
