import { useCallback, useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/Bean';
import { playOrSpeak, whenQuiet } from '@/speech/clips';
import type { Reading } from '@/learn/readings';
import '@/styles/read.css';

const HINT = '点一句，它念给你听';

type Props = {
  reading: Reading;
  onExit: () => void;
  onAnother: () => void;
};

/**
 * 读一页：点哪句念哪句，念到哪句哪句亮。
 *
 * 没有题、没有对错、没有"完成"——它不是练习，是待着的地方。
 * 巩固由两件事顺手发生：一只耳朵听到整句的腔调，一双眼睛同时看见拼音压在汉字上。
 */
export function ReadPage({ reading, onExit, onAnother }: Props) {
  const [lit, setLit] = useState<number | null>(null);
  const [everTapped, setEverTapped] = useState(false);
  const [talking, setTalking] = useState(false);
  const [turning, setTurning] = useState(false);
  const seq = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const say = useCallback((index: number, text: string) => {
    const mine = ++seq.current;
    setEverTapped(true);
    setLit(index);
    playOrSpeak(text);
    void whenQuiet().then(() => {
      if (seq.current === mine) setLit(null);
    });
  }, []);

  const another = () => {
    if (turning) return;
    setTurning(true);
    later(onAnother, 200);
  };

  return (
    <div className="play read" data-lit={lit === null ? undefined : 'true'}>
      <div className="play__sky">
        <div className="play__hill play__hill--a" />
        <div className="play__hill play__hill--b" />
      </div>

      <div className="play__top">
        <span className="play__grow" />
        <button type="button" className="play__exit" onClick={onExit} aria-label="回草地">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="play__body">
        <div className="read__paper" data-turning={turning ? 'true' : undefined}>
          <div className="read__lines">
            {reading.lines.map((line, i) => (
              <button
                key={line.zh}
                type="button"
                className="read__line"
                data-lit={lit === i ? 'true' : undefined}
                data-cue={!everTapped && i === 0 ? 'true' : undefined}
                onClick={() => say(i, line.zh)}
              >
                {line.zh.split('').map((ch, k) => (
                  <span className="read__cell" key={`${ch}-${k}`}>
                    <span className="read__py" aria-hidden>
                      {line.py[k]}
                    </span>
                    <span className="read__zh">{ch}</span>
                  </span>
                ))}
              </button>
            ))}
          </div>
          <button type="button" className="read__another" onClick={another} aria-label="换一首">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
              <path
                d="M4.5 12a7.5 7.5 0 0 1 12.9-5.2M19.5 12a7.5 7.5 0 0 1-12.9 5.2"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <path d="M17.6 3.2v4h-4M6.4 20.8v-4h4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="read__ground">
        <button
          type="button"
          className="read__bean"
          data-face={lit === null ? 'b' : 'a'}
          aria-label="听小土豆说"
          onClick={() => {
            playOrSpeak(HINT);
            setTalking(true);
            later(() => setTalking(false), 2600);
          }}
        >
          {talking && (
            <span className="home__bubble" aria-hidden>
              <i />
              <i />
              <i />
            </span>
          )}
          <Bean size={104} idle mood={lit === null ? 'calm' : 'happy'} />
        </button>
      </div>
    </div>
  );
}
