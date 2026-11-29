/* 版本指纹与首屏必需的那几个文件（含 hashed 产物）由构建时注入：
   版本变了就换一套核心缓存；核心缓存里必须有产物，否则装完立刻断网就是白屏 */

const VERSION = '__SW_VERSION__';
const BASE = '__SW_BASE__';
const CORE_ASSETS = __CORE_ASSETS__;
const AUDIO_MANIFEST = `${BASE}audio-manifest.json`;

/* 音频单独一套缓存且不随版本清：文件名是内容哈希，换版本不代表换音频，
   跟着核心缓存一起删会让每次发布都重下 23M */
const CORE_CACHE = `potato-core-${VERSION}`;
const AUDIO_CACHE = 'potato-audio';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CORE_CACHE);
      /* 逐个入缓存：addAll 会因任意一个 404 让整个 install 失败，那等于没有离线 */
      await Promise.all(
        CORE_ASSETS.map(async (url) => {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) await cache.put(url, res);
          } catch {
            /* 单个失败不拦安装：少一个文件也要能开门 */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CORE_CACHE && key !== AUDIO_CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

/** 只存完整响应：Cache API 拒收 206，存即抛，且录音请求本就是分片的 */
async function putIfUsable(cacheName, request, response) {
  if (!response || response.status !== 200) return;
  try {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
  } catch {
    /* 分片响应（206）、opaque 响应都存不进去，安静跳过 */
  }
}

/* 导航：有网必最新（A6），没网回退到上次存下的首页 */
async function navigation(event) {
  const request = event.request;
  try {
    const fresh = await fetch(request);
    await putIfUsable(CORE_CACHE, BASE, fresh);
    return fresh;
  } catch {
    return (await caches.match(BASE)) || Response.error();
  }
}

/* 产物/字体/图标：文件名带哈希即不可变，命中缓存直接给 */
async function immutable(event) {
  const request = event.request;
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  const fresh = await fetch(request);
  await putIfUsable(CORE_CACHE, request, fresh);
  return fresh;
}

/* 音频：只从"整文件"缓存里取（那是预热存进去的 200）；
   没预热到就直连网络，绝不在这里缓存——这一层拿到的全是 206 */
async function audio(event) {
  const request = event.request;
  const cached = await caches.match(request, { ignoreSearch: true });
  if (cached) return cached;
  return fetch(request);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(navigation(event));
    return;
  }
  if (url.pathname.startsWith(`${BASE}audio/`)) {
    event.respondWith(audio(event));
    return;
  }
  event.respondWith(immutable(event));
});

/** 预热进度广播给所有窗口；A5 要求孩子能看出"还没下完" */
async function broadcast(message) {
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (const client of clients) client.postMessage(message);
}

let warming = false;

/* 取整文件入音频缓存：普通 fetch 不带 Range，得到的是 200 全量 */
async function warm() {
  if (warming) return;
  warming = true;
  try {
    const res = await fetch(AUDIO_MANIFEST, { cache: 'no-cache' });
    if (!res.ok) return;
    const paths = await res.json();
    const cache = await caches.open(AUDIO_CACHE);
    const total = paths.length;
    let done = 0;
    let stored = 0;
    let cursor = 0;

    /* 四路并发：串行太慢，并发太高会把 iPad 的网络队列和存储同时压住 */
    const worker = async () => {
      while (cursor < paths.length) {
        const path = paths[cursor++];
        try {
          if (!(await cache.match(path, { ignoreSearch: true }))) {
            const audioRes = await fetch(path);
            if (audioRes.status === 200) {
              await cache.put(path, audioRes);
              stored += 1;
            }
          }
        } catch {
          /* 单个失败继续走：下次前端打开会重新请求预热 */
        }
        done += 1;
        if (done % 40 === 0 || done === total) await broadcast({ type: 'warm-progress', done, total });
      }
    };

    await Promise.all([worker(), worker(), worker(), worker()]);

    /* 剪掉清单里不再存在的音频：换过文本的旧录音不该永远占着配额 */
    const keep = new Set(paths);
    for (const request of await cache.keys()) {
      const path = new URL(request.url).pathname;
      if (!keep.has(path)) await cache.delete(request);
    }

    await broadcast({ type: 'warm-done', total, stored });
  } finally {
    warming = false;
  }
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'warm') event.waitUntil(warm());
});
