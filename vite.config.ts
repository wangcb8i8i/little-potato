import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * sw 与音频清单都要在构建后才知道（产物名带哈希、音频目录会变），
 * 所以在这里生成：sw 里注入版本指纹与核心资源表，另出一份音频清单给预热用。
 */
function offlineAssets(): Plugin {
  return {
    name: 'offline-assets',
    apply: 'build',
    closeBundle() {
      const dist = at('./dist');
      const template = readFileSync(at('./src/pwa/sw-template.js'), 'utf8');

      const assets = readdirSync(join(dist, 'assets')).map((f) => `/assets/${f}`);
      const core = [
        '/',
        '/manifest.webmanifest',
        '/icon.svg',
        '/icon-180.png',
        '/fonts/wenkai-subset.woff2',
        ...assets,
      ];

      const audio = readdirSync(at('./public/audio')).map((f) => `/audio/${f}`);
      writeFileSync(join(dist, 'audio-manifest.json'), JSON.stringify(audio));

      const version = createHash('sha256')
        .update(core.join('|'))
        .update(template)
        .digest('hex')
        .slice(0, 10);

      const sw = template
        .replace("'__SW_VERSION__'", JSON.stringify(version))
        .replace('__CORE_ASSETS__', JSON.stringify(core));

      if (sw.includes('__SW_') || sw.includes('__CORE_ASSETS__')) {
        throw new Error('sw 模板占位符没替换干净，离线会整体失效');
      }
      writeFileSync(join(dist, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  plugins: [react(), offlineAssets()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
