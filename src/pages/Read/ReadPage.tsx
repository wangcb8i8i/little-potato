import { useCallback, useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/Bean';
import { playOrSpeak, stopAudio, whenQuiet } from '@/speech/clips';
import type { Reading } from '@/learn/readings';
import '@/styles/read.css';

const HINT = '点一句，它念给你听；点小喇叭，整篇念一遍';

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
  const [playing, setPlaying] = useState(false);
  const [fade, setFade] = useState({ top: false, bottom: false });
  const seq = useRef(0);
  const timers = useRef<number[]>([]);
  const sheet = useRef<HTMLDivElement>(null);

  /** 纸沿切开的行要软下来：半截字看上去像排版坏了，不像「下面还有」 */
  const measureFade = useCallback(() => {
    const el = sheet.current;
    if (!el) return;
    const rest = el.scrollHeight - el.clientHeight;
    const top = el.scrollTop > 2;
    const bottom = rest > 2 && el.scrollTop < rest - 2;
    setFade((now) => (now.top === top && now.bottom === bottom ? now : { top, bottom }));
  }, []);

  useEffect(() => {
    measureFade();
  }, [reading, measureFade]);

  useEffect(() => {
    const list = timers.current;
    return () => {
      list.forEach((t) => window.clearTimeout(t));
      stopAudio();
    };
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const say = useCallback((index: number, text: string) => {
    const mine = ++seq.current;
    setPlaying(false);
    setEverTapped(true);
    setLit(index);
    playOrSpeak(text);
    void whenQuiet().then(() => {
      if (seq.current === mine) setLit(null);
    });
  }, []);

  /** 整篇念一遍：一句接一句，念到哪句哪句亮。中途碰任一句、或再点小喇叭，都算他改主意 */
  const playAll = useCallback(async () => {
    if (playing) {
      seq.current += 1;
      stopAudio();
      setPlaying(false);
      setLit(null);
      return;
    }
    const mine = ++seq.current;
    setEverTapped(true);
    setPlaying(true);
    for (const [i, line] of reading.lines.entries()) {
      if (seq.current !== mine) return;
      setLit(i);
      playOrSpeak(line.zh);
      await whenQuiet();
      if (seq.current !== mine) return;
      // 句与句之间留一口：接得太紧，诗就成了一串字
      await new Promise((r) => window.setTimeout(r, 260));
    }
    if (seq.current === mine) {
      setLit(null);
      setPlaying(false);
    }
  }, [playing, reading]);

  /** 长篇念到第几句，那张纸就滚到第几句——孩子看的是字，不能让他自己追 */
  useEffect(() => {
    if (lit === null) return;
    sheet.current?.children[lit]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [lit]);

  // 翻走的纸必须与换上的新内容同一次收回：留一个只进不出的 turning，
  // 新诗就在纸上而 opacity 停在 0——孩子看见的是一整片空草地
  const another = () => {
    if (turning) return;
    // 全场只有一条音轨：不先把上一首正在念的那句掐掉，它会压在新诗上念完
    seq.current += 1;
    stopAudio();
    setPlaying(false);
    setLit(null);
    setTurning(true);
    later(() => {
      onAnother();
      setTurning(false);
    }, 200);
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
          <div
            className="read__lines"
            ref={sheet}
            onScroll={measureFade}
            data-fade-top={fade.top ? 'true' : undefined}
            data-fade-bottom={fade.bottom ? 'true' : undefined}
          >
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
          <button
            type="button"
            className="read__speaker"
            onClick={() => void playAll()}
            data-playing={playing ? 'true' : undefined}
            aria-label={playing ? '停下' : '整篇念一遍'}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden>
              {playing ? (
                <rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" />
              ) : (
                <>
                  <path d="M4 9.5h3.2L12 5.5v13L7.2 14.5H4z" fill="currentColor" />
                  <path
                    d="M15.2 8.6a5 5 0 0 1 0 6.8M17.8 6a8.5 8.5 0 0 1 0 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </>
              )}
            </svg>
          </button>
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
            // 气泡跟着声音走，不跟一个写死的时间走：提示词一长，它就不该先闭上嘴
            void whenQuiet().then(() => setTalking(false));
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
