import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import { PassGate } from '@/pwa/PassGate';
import { WarmPill } from '@/pwa/WarmPill';
import { registerOffline } from '@/pwa/offline';
import '@/styles/tokens.css';
import '@/styles/global.css';
import '@/styles/play.css';
import '@/styles/library.css';
import '@/styles/pic.css';
import '@/styles/home.css';
import '@/styles/system.css';

registerOffline();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 门在应用外面：没过口令就不装应用，也不开始下载 23M 语音 */}
    <PassGate>
      <App />
      <WarmPill />
    </PassGate>
  </StrictMode>
);
