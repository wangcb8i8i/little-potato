let cachedVoices: SpeechSynthesisVoice[] = [];
let readyPromise: Promise<void> | null = null;

export type SpeechReport = {
  supported: boolean;
  chineseVoices: { name: string; lang: string }[];
  chosen: string | null;
  lastText: string | null;
  lastAt: number | null;
  lastError: string | null;
  started: number;
};

const report: SpeechReport = {
  supported: typeof window !== 'undefined' && 'speechSynthesis' in window,
  chineseVoices: [],
  chosen: null,
  lastText: null,
  lastAt: null,
  lastError: null,
  started: 0,
};

/**
 * Chrome 的已知问题：SpeechSynthesisUtterance 若没有被引用住，会在播放前被回收，
 * 引擎就停在 speaking=true 的假状态，后续每句都会被立刻取消（表现为全程无声）。
 * 所以所有未播完的 utterance 都留在这里。
 */
const pendingUtterances = new Set<SpeechSynthesisUtterance>();
/** 上一句我们发出去的、还没结束的朗读 */
let activeUtterance: SpeechSynthesisUtterance | null = null;
/** 上一句是否已经真的开始播（onstart 到了）。没开始就取消，是 Chrome 卡死的入口。 */
let activeStarted = false;
let recovering = false;

export type SpeechLogEntry = {
  at: number;
  text: string;
  voice: string | null;
  started: boolean;
  error: string | null;
};

export const speechLog: SpeechLogEntry[] = [];

function synth(): SpeechSynthesis | null {
  if (typeof window === 'undefined') return null;
  return 'speechSynthesis' in window ? window.speechSynthesis : null;
}

function refresh(): void {
  const s = synth();
  if (!s) return;
  const all = s.getVoices();
  if (all.length) cachedVoices = all;
  report.chineseVoices = cachedVoices
    .filter((voice) => voice.lang.toLowerCase().startsWith('zh'))
    .map((voice) => ({ name: voice.name, lang: voice.lang }));
}

/** 语音列表在部分浏览器里异步到达：先拿一次，拿不到就等 voiceschanged */
export function ensureVoices(): Promise<void> {
  const s = synth();
  if (!s) return Promise.resolve();
  refresh();
  if (cachedVoices.length) return Promise.resolve();
  if (!readyPromise) {
    readyPromise = new Promise<void>((resolve) => {
      const finish = () => {
        refresh();
        resolve();
      };
      s.addEventListener('voiceschanged', finish, { once: true });
      window.setTimeout(finish, 2000);
    });
  }
  return readyPromise;
}

export function getChineseVoices(): SpeechSynthesisVoice[] {
  if (!cachedVoices.length) refresh();
  return cachedVoices.filter((voice) => voice.lang.toLowerCase().startsWith('zh'));
}

export function speechHasChinese(): boolean {
  return getChineseVoices().length > 0;
}

export function getVoiceOptions(): { uri: string; label: string }[] {
  // Eddy 在 macOS 上只会发出噪声或不出声，但系统仍会列出它；不标注就会变成陷阱
  const broken = /^eddy/i;
  return getChineseVoices().map((voice) => ({
    uri: voice.voiceURI,
    label: `${voice.name}（${voice.lang}）${broken.test(voice.name) ? '· 可能不出声' : ''}`,
  }));
}

export function pickPreferredVoice(voiceUri?: string | null): SpeechSynthesisVoice | null {
  const chinese = getChineseVoices();
  if (voiceUri) {
    const explicit = chinese.find((voice) => voice.voiceURI === voiceUri);
    if (explicit) return explicit;
  }
  const hints = ['tingting', 'meijia', 'female', '女', 'xiaoxiao', 'huihui', 'mandarin'];
  const local = chinese.filter((voice) => voice.localService);
  const pickFrom = (list: SpeechSynthesisVoice[]) =>
    list.find((voice) => hints.some((hint) => voice.name.toLowerCase().includes(hint))) ?? list[0];
  return pickFrom(local) ?? pickFrom(chinese) ?? null;
}

export type SpeakOptions = {
  muted?: boolean;
  voiceUri?: string | null;
  rate?: number;
};

/**
 * 朗读。
 *
 * 只做一件事：cancel → resume → speak，和能出声的最小页面完全一致。
 * 不做「先等上一句结束」「超时重试」这类补偿——在语音列表很大的机器上
 * （实测 210 个语音），引擎首次启动慢于任何超时阈值，补偿逻辑会把每一句
 * 都当成失败取消掉，表现就是全程无声。
 */
export function speak(text: string, options: SpeakOptions = {}): void {
  const s = synth();
  const entry: SpeechLogEntry = {
    at: Date.now(),
    text,
    voice: null,
    started: false,
    error: null,
  };
  speechLog.unshift(entry);
  speechLog.length = Math.min(speechLog.length, 8);

  if (!s) {
    entry.error = '浏览器不支持 speechSynthesis';
    return;
  }
  if (options.muted) {
    entry.error = '静音已开';
    return;
  }

  const voice = options.voiceUri ? pickPreferredVoice(options.voiceUri) : null;
  const utterance = new SpeechSynthesisUtterance(text);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = 'zh-CN';
  }
  utterance.rate = options.rate ?? 0.9;
  utterance.volume = 1;

  entry.voice = voice ? `${voice.name}/${voice.lang}${voice.localService ? '/本地' : '/网络'}` : null;
  report.lastText = text;
  report.lastAt = entry.at;
  report.chosen = entry.voice;

  utterance.onstart = () => {
    entry.started = true;
    report.started += 1;
    report.lastError = null;
    activeStarted = true;
  };
  utterance.onend = () => {
    pendingUtterances.delete(utterance);
    if (activeUtterance === utterance) {
      activeUtterance = null;
      activeStarted = false;
    }
  };
  utterance.onerror = (event) => {
    const message = String(event.error ?? 'unknown');
    entry.error = message;
    pendingUtterances.delete(utterance);
    if (activeUtterance === utterance) {
      activeUtterance = null;
      activeStarted = false;
    }
    if (message !== 'canceled' && message !== 'interrupted') report.lastError = message;
  };

  pendingUtterances.add(utterance);
  // 只取消「已经在播」的上一句。取消一句还没开始的，是 Chrome 卡死 speaking=true 的入口。
  if (activeUtterance && activeStarted) s.cancel();
  activeUtterance = utterance;
  activeStarted = false;
  s.resume();
  s.speak(utterance);

  // 6 秒还没开始才处理：语音列表很大的机器上，引擎首次启动本身就要几秒，
  // 短超时会误判成失败，反而把正常的句子取消掉。
  const thisEntry = entry;
  window.setTimeout(() => {
    if (thisEntry.started || recovering) return;
    const current = window.speechSynthesis;
    if (!current) return;
    recovering = true;
    const wedged = current.speaking;
    thisEntry.error = wedged ? '卡住·复位重读' : '未开始·重读';
    // 只有「引擎声称在播但我们这句根本没开始」才取消；只是没排上就直接重读
    if (wedged) {
      current.cancel();
      current.pause();
      current.resume();
    }
    window.setTimeout(() => {
      const retry = new SpeechSynthesisUtterance(text);
      if (voice) {
        retry.voice = voice;
        retry.lang = voice.lang;
      } else {
        retry.lang = 'zh-CN';
      }
      retry.rate = utterance.rate;
      retry.volume = 1;
      retry.onstart = () => {
        thisEntry.started = true;
        report.started += 1;
        activeStarted = true;
      };
      retry.onend = () => {
        if (activeUtterance === retry) {
          activeUtterance = null;
          activeStarted = false;
        }
      };
      pendingUtterances.add(retry);
      activeUtterance = retry;
      current.resume();
      current.speak(retry);
      recovering = false;
    }, wedged ? 400 : 0);
  }, 6000);
}

/**
 * 停止朗读。
 * 只在「已经在播」时才 cancel：取消一句还没开始的，会让 Chrome 的引擎卡在
 * speaking=true 的假状态，之后所有朗读都静音。
 */
export function stopSpeaking(): void {
  const s = synth();
  if (!s) return;
  if (activeStarted) s.cancel();
  pendingUtterances.clear();
  activeUtterance = null;
  activeStarted = false;
}

/** 引擎卡住时的手动复位（家长页里有按钮） */
export function resetSpeechEngine(): void {
  const s = synth();
  if (!s) return;
  pendingUtterances.clear();
  activeUtterance = null;
  s.cancel();
  s.pause();
  s.resume();
}

export function speechReport(): SpeechReport {
  refresh();
  return { ...report };
}
