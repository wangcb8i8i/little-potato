import { Component, type ReactNode } from 'react';

/**
 * 渲染崩了不能只剩一张白纸。
 *
 * 孩子手上没有后退键：一屏白页就是锁死在里面。这里唯一给的是回到草地的路。
 * 开发期把那句错文摆在按钮下面——崩在哪个屏、错在哪一行，看截图就够了。
 */
export class ErrorCatch extends Component<{ children: ReactNode }, { failed: boolean; why: string }> {
  state = { failed: false, why: '' };

  static getDerivedStateFromError(error: unknown) {
    const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    return { failed: true, why: message };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash">
        <button type="button" className="crash__go" onClick={() => window.location.reload()}>
          回草地
        </button>
        {import.meta.env.DEV && this.state.why ? <code className="crash__why">{this.state.why}</code> : null}
      </div>
    );
  }
}
