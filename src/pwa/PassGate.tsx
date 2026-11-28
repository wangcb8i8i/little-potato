import { useState, type FormEvent, type ReactNode } from 'react';
import { passed, tryPass } from './passphrase';
import '@/styles/gate.css';

/** 门在页面这一层：只决定渲不渲染应用，不拦资源请求，断网也能过 */
export function PassGate({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(passed);
  const [wrong, setWrong] = useState(false);

  if (open) return <>{children}</>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const input = form.elements.namedItem('pass') as HTMLInputElement;
    if (await tryPass(input.value)) {
      setOpen(true);
      return;
    }
    setWrong(true);
    input.value = '';
    input.focus();
  };

  return (
    <div className="gate">
      <form className="gate__card" onSubmit={submit}>
        <p className="gate__name">小土豆</p>
        <input
          className="gate__input"
          name="pass"
          type="password"
          inputMode="text"
          autoFocus
          autoComplete="current-password"
          placeholder="口令"
          aria-label="口令"
        />
        <button className="gate__go" type="submit">
          进入
        </button>
        <p className="gate__hint" role={wrong ? 'alert' : undefined}>
          {wrong ? '口令不对' : '问一下家里的大人'}
        </p>
      </form>
    </div>
  );
}
