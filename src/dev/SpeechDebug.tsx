import { useEffect, useState } from 'react';
import { speechLog, speechReport } from '@/speech/tts';

type Variant = 'A' | 'B' | 'C' | 'D';

/** 开发用：?debug 时显示语音实际发生了什么，并提供四条对照路径 */
export function SpeechDebug({ muted }: { muted: boolean }) {
  const [, setTick] = useState(0);
  const [results, setResults] = useState<Record<string, string>>({});

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 500);
    return () => window.clearInterval(id);
  }, []);

  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const report = speechReport();

  function run(variant: Variant) {
    if (!synth) return;
    const label = `测试${variant}`;
    const u = new SpeechSynthesisUtterance(label);
    u.lang = 'zh-CN';
    u.rate = 0.9;
    u.volume = 1;
    const stamp = `${new Date().toLocaleTimeString()}`;
    u.onstart = () => setResults((r) => ({ ...r, [variant]: `${stamp} 已开始` }));
    u.onend = () => setResults((r) => ({ ...r, [variant]: `${stamp} 已播完` }));
    u.onerror = (e) =>
      setResults((r) => ({ ...r, [variant]: `${stamp} 失败：${String(e.error)}` }));

    if (variant === 'D') {
      const zh = synth.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith('zh'));
      const local = zh.filter((voice) => voice.localService);
      const voice = local[0] ?? zh[0];
      if (voice) {
        u.voice = voice;
        u.lang = voice.lang;
      }
    }

    if (variant === 'A') {
      synth.speak(u);
    } else if (variant === 'B') {
      synth.resume();
      synth.speak(u);
    } else {
      synth.cancel();
      synth.resume();
      synth.speak(u);
    }
    setResults((r) => ({ ...r, [variant]: `${stamp} 已调用` }));
  }

  return (
    <div className="speech-debug">
      <div>
        静音={String(muted)} · 语音 {synth?.getVoices().length ?? 0} · 中文 {report.chineseVoices.length} ·
        speaking {String(synth?.speaking)} / pending {String(synth?.pending)} / paused{' '}
        {String(synth?.paused)}
      </div>
      <div>
        {(['A', 'B', 'C', 'D'] as Variant[]).map((v) => (
          <button key={v} type="button" className="speech-debug__btn" onClick={() => run(v)}>
            {v}
          </button>
        ))}
        <span className="speech-debug__hint">
          A=直接 speak｜B=resume+speak｜C=cancel+resume+speak｜D=C+指定本地中文语音
        </span>
      </div>
      {(Object.keys(results) as Variant[]).map((v) => (
        <div key={v}>
          {v}: {results[v]}
        </div>
      ))}
      {speechLog.map((entry) => (
        <div key={entry.at} className={entry.error ? 'is-bad' : entry.started ? 'is-ok' : ''}>
          {new Date(entry.at).toLocaleTimeString()} 「{entry.text}」 voice={entry.voice ?? '默认'}{' '}
          {entry.started ? '已开始' : '未开始'}
          {entry.error ? ` 错误=${entry.error}` : ''}
        </div>
      ))}
    </div>
  );
}
