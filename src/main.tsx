import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import { ErrorCatch } from '@/components/ErrorCatch';
import { PassGate } from '@/pwa/PassGate';
import { WarmPill } from '@/pwa/WarmPill';
import { registerOffline } from '@/pwa/offline';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/styles/play.css';
import '@/styles/library.css';
import '@/styles/en.css';
import '@/styles/home.css';
import '@/styles/system.css';

registerOffline();

/* 这个应用不读查询串：地址里留下的 ?xxx 只会被书签与分享一路带下去，
   而它看起来像「有参数在起作用」，下一个人（或下一个 agent）会去追一个不存在的开关 */
if (window.location.search) {
  window.history.replaceState(null, '', window.location.pathname);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 门在应用外面：没过口令就不装应用，也不开始下载 23M 语音 */}
    <PassGate>
      <ErrorCatch>
        <App />
      </ErrorCatch>
      <WarmPill />
    </PassGate>
  </StrictMode>
);
