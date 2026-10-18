let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoices(): SpeechSynthesisVoice[] {
  if (!('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) cachedVoices = voices;
  return cachedVoices;
}

export function onVoicesChanged(callback: () => void): () => void {
  if (!('speechSynthesis' in window)) return () => {};
  const handler = () => {
    loadVoices();
    callback();
  };
  window.speechSynthesis.addEventListener('voiceschanged', handler);
  return () => window.speechSynthesis.removeEventListener('voiceschanged', handler);
}

export function getChineseVoices(): SpeechSynthesisVoice[] {
  return loadVoices().filter((voice) => voice.lang.toLowerCase().startsWith('zh'));
}

export function getVoiceOptions(): { uri: string; label: string }[] {
  return getChineseVoices().map((voice) => ({
    uri: voice.voiceURI,
    label: voice.name,
  }));
}

export function pickPreferredVoice(
  voiceUri?: string | null
): SpeechSynthesisVoice | null {
  const chineseVoices = getChineseVoices();
  if (voiceUri) {
    const explicit = chineseVoices.find((voice) => voice.voiceURI === voiceUri);
    if (explicit) return explicit;
  }
  const femaleHints = [
    'tingting',
    'meijia',
    'female',
    '女',
    'xiaoxiao',
    'huihui',
  ];
  const female = chineseVoices.find((voice) =>
    femaleHints.some((hint) => voice.name.toLowerCase().includes(hint))
  );
  return female ?? chineseVoices[0] ?? null;
}

export type SpeakOptions = {
  muted?: boolean;
  voiceUri?: string | null;
  rate?: number;
};

export function speak(text: string, options: SpeakOptions = {}): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  if (options.muted) return;

  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickPreferredVoice(options.voiceUri);
  if (voice) utterance.voice = voice;
  utterance.lang = voice?.lang ?? 'zh-CN';
  utterance.rate = options.rate ?? 0.9;
  utterance.pitch = 1.05;
  window.speechSynthesis.speak(utterance);
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}
