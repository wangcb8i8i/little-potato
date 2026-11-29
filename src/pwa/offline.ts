/** 预热进度：total 未知时还没拿到清单，done===total 即下完 */
export type WarmProgress = { done: number; total: number };

const supported = () => import.meta.env.PROD && 'serviceWorker' in navigator;

export function registerOffline(): void {
  if (!supported()) return;
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
    /* 注册失败不影响在线使用；离线能力降级而已 */
  });
}

/**
 * 让 sw 去把整份音频取回本地。返回退订函数。
 * sw 不在（开发期、注册失败）时什么都不发生——界面据此不显示进度条。
 */
export function warmAudio(onProgress: (progress: WarmProgress) => void): () => void {
  if (!supported()) return () => {};

  let closed = false;
  const onMessage = (event: MessageEvent) => {
    const data = event.data as { type?: string; done?: number; total?: number } | null;
    if (!data || closed) return;
    if (data.type === 'warm-progress') onProgress({ done: data.done ?? 0, total: data.total ?? 0 });
    if (data.type === 'warm-done') onProgress({ done: data.total ?? 0, total: data.total ?? 0 });
  };

  navigator.serviceWorker.addEventListener('message', onMessage);
  navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage({ type: 'warm' }))
    .catch(() => {});

  return () => {
    closed = true;
    navigator.serviceWorker.removeEventListener('message', onMessage);
  };
}
