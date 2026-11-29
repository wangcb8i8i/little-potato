import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** GitHub Pages 把站挂在 /<仓库名>/ 下；本地与其它根路径托管用 PUBLIC_BASE=/ 覆盖 */
const DEFAULT_BASE = '/little-potato/';

const withBase = (base: string, path: string) => `${base}${path}`.replace(/\/{2,}/g, '/');

/**
 * sw 与音频清单都要在构建后才知道（产物名带哈希、音频目录会变），
 * 所以在这里生成：sw 里注入版本指纹、站点前缀与核心资源表，另出一份音频清单给预热用。
 */
function offlineAssets(base: string): Plugin {
  return {
    name: 'offline-assets',
    apply: 'build',
    closeBundle() {
      const dist = at('./dist');
      const template = readFileSync(at('./src/pwa/sw-template.js'), 'utf8');

      const assets = readdirSync(join(dist, 'assets')).map((f) => withBase(base, `assets/${f}`));
      const core = [
        base,
        withBase(base, 'manifest.webmanifest'),
        withBase(base, 'icon.svg'),
        withBase(base, 'icon-180.png'),
        withBase(base, 'fonts/wenkai-subset.woff2'),
        ...assets,
      ];

      const audio = readdirSync(at('./public/audio')).map((f) => withBase(base, `audio/${f}`));
      writeFileSync(join(dist, 'audio-manifest.json'), JSON.stringify(audio));

      const version = createHash('sha256')
        .update(core.join('|'))
        .update(template)
        .digest('hex')
        .slice(0, 10);

      const sw = template
        .replace("'__SW_VERSION__'", JSON.stringify(version))
        .replace("'__SW_BASE__'", JSON.stringify(base))
        .replace('__CORE_ASSETS__', JSON.stringify(core));

      if (/__SW_|__CORE_ASSETS__/.test(sw)) {
        throw new Error('sw 模板占位符没替换干净，离线会整体失效');
      }
      writeFileSync(join(dist, 'sw.js'), sw);
    },
  };
}

export default defineConfig(({ command }) => {
  /* dev 下留在根上，省得每次开都记着一个前缀；构建产物按真实部署路径来 */
  const base = command === 'serve' ? (process.env.PUBLIC_BASE ?? '/') : (process.env.PUBLIC_BASE ?? DEFAULT_BASE);

  return {
    base,
    plugins: [react(), offlineAssets(base)],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  };
});
