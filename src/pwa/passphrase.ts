/**
 * 纸门：口令只在浏览器里比对，通过后把指纹记在本机。
 * 挡的是"拿到链接随手点进来"的人；懂开发者工具的人绕得过去——这一条在对齐时已讲明并接受。
 * 为了让改口令不牵动别处，只改 PASS_HASH 一行（算法见 gateHash）。
 */
const PASS_HASH = '8266498d969081c29737b8daeb5b51d60e56d008fff243a39d16c3032d42f6cf';

const KEY = 'potato.gate.v1';

const store = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export async function gateHash(input: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return `plain:${input}`;
  const digest = await subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** 没设口令 = 门没装：直接放行，避免把自己锁在外面 */
export function gateInstalled(): boolean {
  return PASS_HASH.length > 0;
}

export function passed(): boolean {
  if (!gateInstalled()) return true;
  return store()?.getItem(KEY) === PASS_HASH;
}

export async function tryPass(input: string): Promise<boolean> {
  const hash = await gateHash(input.trim());
  if (hash !== PASS_HASH) return false;
  store()?.setItem(KEY, hash);
  return true;
}
