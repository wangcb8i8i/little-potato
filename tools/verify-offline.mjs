/**
 * 离线能力验收：用真实 Chrome 跑一遍 sw 的三条承诺。
 *
 *   npm run verify:offline            # 先 build，再自测
 *   CHROME_PATH=... npm run verify:offline
 *
 * 验的是线上会发生的事，不是源码长什么样：
 *   1. 首次打开后核心资源进了缓存（装完立刻断网不白屏）
 *   2. 断网时页面与脚本仍可用，音频取整文件而不是拿 HTML 顶替
 *   3. 有网时拿到的是这次构建的 HTML（不被旧缓存扣住）
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = `${ROOT}dist`;
const PROFILE = `${ROOT}.scratch/chrome-offline`;
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 4173;
/** 给了 APP_URL 就验线上，否则在本机按同样的子路径起一份 */
const LIVE = process.env.APP_URL || '';
/** 线上挂在仓库子路径下，本地验也得走同一条路径，否则验的不是会上线的那一份 */
const BASE_PATH = (LIVE ? new URL(LIVE).pathname : (process.env.PUBLIC_BASE || '/little-potato/')).replace(/\/?$/, '/');
const ORIGIN = live_or_origin();
const APP = LIVE || `${ORIGIN}${BASE_PATH}`;

function live_or_origin() {
  return LIVE ? new URL(LIVE).origin : `http://127.0.0.1:${PORT}`;
}

class Cdp {
  #ws;
  #id = 0;
  #pending = new Map();
  #listeners = new Map();

  static async attach(wsUrl) {
    const cdp = new Cdp();
    cdp.#ws = new WebSocket(wsUrl);
    await new Promise((resolve, reject) => {
      cdp.#ws.addEventListener('open', resolve, { once: true });
      cdp.#ws.addEventListener('error', reject, { once: true });
    });
    cdp.#ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && cdp.#pending.has(msg.id)) {
        const { resolve, reject } = cdp.#pending.get(msg.id);
        cdp.#pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
        return;
      }
      const waiters = cdp.#listeners.get(msg.method);
      if (waiters?.length) waiters.shift()(msg.params);
    });
    return cdp;
  }

  send(method, params = {}) {
    const id = ++this.#id;
    this.#ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.#pending.set(id, { resolve, reject }));
  }

  once(method) {
    return new Promise((resolve) => {
      const list = this.#listeners.get(method) ?? [];
      list.push(resolve);
      this.#listeners.set(method, list);
    });
  }

  close() {
    this.#ws.close();
  }
}

/** 任何一步卡住都要立刻报出来，不能挂在那儿让人干等 */
const withTimeout = (promise, ms, label) =>
  Promise.race([
    promise,
    sleep(ms).then(() => {
      throw new Error(`超时 ${ms}ms：${label}`);
    }),
  ]);

/** 口令指纹从源码读：验的是"过了门之后"的可用性，得先在这台设备上把门过掉 */
const PASS_HASH = readFileSync(`${ROOT}src/pwa/passphrase.ts`, 'utf8').match(/PASS_HASH = '([^']*)'/)?.[1] ?? '';

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok, detail });

/** 自带预览服务：不依赖外部是否已经把 dist 端上来 */
async function serve() {
  const server = spawn(`${ROOT}node_modules/.bin/vite`, ['preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1', `--base=${BASE_PATH}`], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  for (let i = 0; i < 100; i += 1) {
    try {
      const res = await fetch(APP);
      if (res.ok) return server;
    } catch {
      /* 还没起来 */
    }
    await sleep(200);
  }
  server.kill();
  throw new Error('预览服务没起来');
}

async function launch() {
  rmSync(PROFILE, { recursive: true, force: true });
  mkdirSync(PROFILE, { recursive: true });
  const child = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--remote-debugging-port=0',
    `--user-data-dir=${PROFILE}`,
    'about:blank',
  ]);
  const portFile = `${PROFILE}/DevToolsActivePort`;
  for (let i = 0; i < 100; i += 1) {
    if (existsSync(portFile)) break;
    await sleep(100);
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0].trim();
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  return { child, cdp: await Cdp.attach(page.webSocketDebuggerUrl) };
}

async function main() {
  if (!existsSync(`${DIST}/sw.js`)) throw new Error('dist 里没有 sw.js，先 npm run build');
  const watchdog = setTimeout(() => {
    console.error('整体超时 180s，收摊');
    process.exit(1);
  }, 180000);
  watchdog.unref();
  const server = LIVE ? null : await serve();
  const { child, cdp } = await launch();
  const goto = async (url) => {
    const loaded = cdp.once('Page.loadEventFired');
    await cdp.send('Page.navigate', { url });
    // 断网时的导航不会走到 load，超时即认为页面已定局
    await withTimeout(loaded, 8000, `导航 ${url}`).catch(() => {});
  };
  const js = async (expression) => {
    const { result, exceptionDetails } = await withTimeout(
      cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }),
      15000,
      `执行 ${expression.slice(0, 60)}`
    );
    if (exceptionDetails) {
      throw new Error(`${expression} → ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
    }
    return result.value;
  };
  const offline = (on) =>
    cdp.send('Network.emulateNetworkConditions', {
      offline: on,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    });

  try {
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    // 1 · 首次打开：sw 装好、核心资源进缓存
    await goto(APP);
    const active = await js('navigator.serviceWorker.ready.then((r) => !!(r.active || r.waiting))');
    check('sw 装好并接管', active === true);

    const coreKey = await js(
      "caches.keys().then((ks) => ks.find((k) => k.startsWith('potato-core-')) || '')"
    );
    const coreCount = coreKey
      ? await js(`caches.open(${JSON.stringify(coreKey)}).then((c) => c.keys()).then((k) => k.length)`)
      : 0;
    check('核心缓存含构建产物', coreCount >= 7, `${coreCount} 个条目 @ ${coreKey}`);

    // 2 · 有网必最新
    if (LIVE) {
      const deployed = await js("document.querySelector('script[src]').getAttribute('src')");
      const local = readFileSync(`${DIST}/index.html`, 'utf8').match(/src="([^"]*\.js)"/)?.[1] ?? '';
      check('线上入口与本地构建同一次', deployed === local, `${deployed} vs ${local}`);
    } else {
      const indexPath = `${DIST}/index.html`;
      const original = readFileSync(indexPath, 'utf8');
      writeFileSync(indexPath, original.replace('</body>', '<!--marker-sw-fresh--></body>'));
      await goto(APP);
      const fresh = await js("document.documentElement.outerHTML.includes('marker-sw-fresh')");
      check('有网时拿到新 HTML', fresh === true);
      writeFileSync(indexPath, original);
    }

    // 2.5 · 过门：真实设备上过一次就不再问，这里照做
    if (PASS_HASH) {
      await js(`localStorage.setItem('potato.gate.v1', ${JSON.stringify(PASS_HASH)})`);
      await goto(APP);
      const gateGone = await js("document.querySelector('.gate') === null");
      check('过了口令的设备不再显示门', gateGone === true);
    }

    // 3 · 断网：页面、脚本、音频三条路
    await offline(true);
    await goto(APP);
    const rendered = await js("document.getElementById('root').textContent.trim().length");
    const gateShown = await js("document.querySelector('.gate') !== null");
    check('断网能进应用（不是停在门口）', rendered > 0 && !gateShown, `首屏文本 ${rendered} 字，口令页=${gateShown}`);

    const scriptOk = await js(
      `fetch(${JSON.stringify(BASE_PATH)} + 'assets/' + [...document.querySelectorAll('script[src]')].map((s) => s.src.split('/assets/')[1])[0]).then((r) => r.status).catch(() => 0)`
    );
    check('断网能取到主脚本', scriptOk === 200, `HTTP ${scriptOk}`);

    // 4 · 预热：联网后让 sw 下音频，观察缓存增长
    await offline(false);
    await goto(APP);
    await js("navigator.serviceWorker.ready.then((r) => r.active.postMessage({ type: 'warm' }))");

    let audioCount = 0;
    for (let i = 0; i < 60; i += 1) {
      await sleep(500);
      audioCount = await js(
        "caches.open('potato-audio').then((c) => c.keys()).then((k) => k.length).catch(() => 0)"
      );
      if (audioCount >= (LIVE ? 60 : 200)) break;
    }
    check('音频预热在写入', audioCount >= (LIVE ? 60 : 200), `${audioCount} 个已缓存`);

    // 5 · 断网放音频：缓存里是整文件，分片请求也应拿到内容而不是 HTML
    const firstAudio = await js(
      "caches.open('potato-audio').then((c) => c.keys()).then((k) => k[0] ? new URL(k[0].url).pathname : '')"
    );
    await offline(true);
    const audioRes = await js(
      `fetch(${JSON.stringify(firstAudio)}, { headers: { Range: 'bytes=0-99' } }).then(async (r) => ({ status: r.status, type: r.headers.get('content-type'), bytes: (await r.arrayBuffer()).byteLength })).catch((e) => ({ status: 0, type: String(e), bytes: 0 }))`
    );
    check(
      '断网音频可播（非 HTML 顶替）',
      audioRes.status > 0 && !String(audioRes.type).includes('html') && audioRes.bytes > 0,
      `HTTP ${audioRes.status} ${audioRes.type} ${audioRes.bytes}B`
    );
  } finally {
    cdp.close();
    child.kill();
    server?.kill();
    await sleep(300);
  }

  clearTimeout(watchdog);
  for (const { name, ok, detail } of results) {
    console.log(`${ok ? '✓' : '✗'} ${name}${detail ? `  （${detail}）` : ''}`);
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} 通过`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
