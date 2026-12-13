/**
 * 说：听小豆说一遍，他按住麦克风说，松手听自己。
 *
 * 全产品第一次让「开口」有回声。没有语音识别，所以这一屏不判对错，也不给花——
 * 它只做一件事：把他刚说的那一句放回给他，紧挨着小豆那一句。差在哪是他自己听出来的。
 *
 * 录音只在内存里活一次：他松手就有一份 blob，听完就扔掉，不落盘、不出机器。
 * 不给麦克风也能走完这一屏，但那时它只剩「听」，屏幕上不许装作听见了他。
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/Bean';
import { SpeakerGlyph } from '@/components/Glyph';

type Mode = 'ready' | 'recording' | 'take' | 'denied';

type Props = {
  /** 他要跟的那一句：屏上摆成字，声音同时放 */
  text: string;
  /** 小豆先问的那一句：摆小一档，说的是这一轮的先后 */
  ask?: string;
  askZh?: string;
  /** 他要跟的那一句的意思是 */
  zh: string;
  muted: boolean;
  /** 重放小豆问的那一句 */
  onAsk: () => void;
  /** 重放他要跟的那一句 */
  onModel: () => void;
  onNext: () => void;
  /** 拒绝麦克风那一句得有人念出来：孩子不认字，屏幕上的字对他是空的 */
  onSay: (text: string) => void;
};

function MicGlyph({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M5 11a7 7 0 0 0 14 0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function EnSay({ text, ask, askZh, zh, muted, onAsk, onModel, onNext, onSay }: Props) {
  const [mode, setMode] = useState<Mode>('ready');
  const [heardSelf, setHeardSelf] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const take = useRef<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

  const drop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    recorder.current = null;
    if (take.current) URL.revokeObjectURL(take.current);
    take.current = null;
  }, []);

  useEffect(() => drop, [drop]);

  async function start() {
    if (mode === 'recording') return;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(media);
      rec.ondataavailable = (event) => {
        if (event.data.size) chunks.push(event.data);
      };
      rec.onstop = () => {
        drop();
        const blob = new Blob(chunks, { type: chunks[0]?.type || 'audio/webm' });
        if (take.current) URL.revokeObjectURL(take.current);
        take.current = URL.createObjectURL(blob);
        setMode('take');
        setHeardSelf(true);
        if (muted) return;
        // 先听他自己的，再听小豆的：顺序反过来就成了「先学标准音再说」，比的是模仿不是差别
        const audio = new Audio(take.current);
        player.current = audio;
        void audio.play().catch(() => undefined);
      };
      recorder.current = rec;
      rec.start();
      setMode('recording');
      // 录之前先断掉还在放的声音，不然小豆那句会被一起录进去
      player.current?.pause();
    } catch {
      // 没有麦克风就只剩「听」：不装作听见了他，也不能把他锁在屏上
      setMode('denied');
      setHeardSelf(true);
      onSay('这一遍没有麦克风');
    }
  }

  function stop() {
    const rec = recorder.current;
    if (rec && rec.state === 'recording') rec.stop();
  }

  const done = mode === 'take' || (mode === 'denied' && heardSelf);

  return (
    <div className={`ensay ensay--${mode}`}>
      {/* 一轮对话摆成两件事：小豆问的那句（小一档，点它就重问），
          和你要跟着说的那句（大一档，点它就把标准音再放一遍）。
          这一轮必须在这里出现——「听懂」要考的正是这一轮的先后，没出现过就只能猜 */}
      {ask && (
        <button type="button" className="ensay__ask" onClick={onAsk} aria-label="再听一遍他问的">
          <Bean size={40} idle mood="focus" />
          <span className="ensay__askblock">
            <span className="ensay__asktext">{ask}</span>
            <span className="ensay__askzh">{askZh}</span>
          </span>
          <SpeakerGlyph size={18} />
        </button>
      )}

      <button type="button" className="ensay__line" onClick={onModel} aria-label="再听一遍这一句">
        <span className="ensay__lineblock">
          <span className="ensay__linetext">{text}</span>
          <span className="ensay__zh">{zh}</span>
        </span>
        <SpeakerGlyph size={22} />
      </button>

      <div className="ensay__acts">
      {mode === 'denied' ? (
        <span className="ensay__mic is-off" aria-hidden>
          <MicGlyph />
        </span>
      ) : (
        <button
          type="button"
          className={mode === 'recording' ? 'ensay__mic is-on' : 'ensay__mic'}
          onClick={() => {
            if (mode === 'recording') stop();
            else void start();
          }}
          aria-label={mode === 'recording' ? '说完了' : '轮到你说'}
        >
          <MicGlyph />
        </button>
      )}

      </div>

      {done && (
        <button type="button" className="replay-go" onClick={onNext} aria-label="往下">
          <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden>
            <path
              d="M9 5l7 7-7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
