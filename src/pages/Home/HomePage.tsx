import { useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/Bean';
import { playOrSpeak } from '@/speech/clips';

/** 一站：孩子只看图标与「走过没」，关名只给家长 */
export type HomeStation = {
  key: string;
  name: string;
  /** 这一科下一个该做的关名；null = 这一科已经都稳了 */
  next: string | null;
  doneToday: boolean;
  resume: boolean;
};

const GREETING = '小土豆在这儿，我们开始吧';

/** 三条路的形状：起点是路口的岔心，终点落在各自站牌脚下。横竖屏各一套坐标。 */
const ROADS = {
  land: [
    'M50 94 C 35 89, 23 84, 13 76',
    'M50 94 C 47 87, 42 81, 37 74',
    'M50 94 C 53 87, 58 81, 63 74',
    'M50 94 C 65 89, 77 84, 87 76',
  ],
  port: [
    'M50 92 C 34 87, 22 80, 13 70',
    'M50 92 C 47 84, 42 76, 37 66',
    'M50 92 C 53 84, 58 76, 63 66',
    'M50 92 C 66 87, 78 80, 87 70',
  ],
};

/** 站牌图标：只用形状，不靠认字 */
function IconPinyin() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <path
        d="M5 7h22a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H15l-6 5v-5H5a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3Z"
        fill="currentColor"
        opacity="0.26"
      />
      <path d="M11 13v7M16 10v13M21 13v7" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

function IconChar() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <rect x="3" y="4" width="26" height="24" rx="4" fill="currentColor" opacity="0.3" />
      <rect x="3" y="4" width="26" height="24" rx="4" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M9 12h14M9 19.5h9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function IconMath() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <path d="M8 7v12M2 13h12" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M19 21h11" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
      <path d="M19 12h11" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" opacity="0.45" />
    </svg>
  );
}

/** 英语：一个说话的方块加一个洋字母，不靠认字 */
function IconEnglish() {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden>
      <rect x="2" y="6" width="22" height="16" rx="4" fill="currentColor" opacity="0.26" />
      <path d="M8 22l-2 6 7-6z" fill="currentColor" opacity="0.26" />
      <path d="M7 15l3-5 3 5M8.2 13.4h3.6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <circle cx="24" cy="20" r="6.4" fill="currentColor" opacity="0.5" />
      <path d="M21.4 20h5.2M24 17.4v5.2" stroke="#fff8ec" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

const ICONS: Record<string, () => React.ReactElement> = {
  pinyin: IconPinyin,
  char: IconChar,
  math: IconMath,
  en: IconEnglish,
};

type Props = {
  stations: HomeStation[];
  onPick: (key: string) => void;
  onParents: () => void;
};

export function HomePage({ stations, onPick, onParents }: Props) {
  const [leaving, setLeaving] = useState<string | null>(null);
  const [talking, setTalking] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((t) => window.clearTimeout(t));
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const pick = (station: HomeStation) => {
    if (leaving || !station.next) return;
    setLeaving(station.key);
    later(() => onPick(station.key), 260);
  };

  const greet = () => {
    playOrSpeak(GREETING);
    setTalking(true);
    later(() => setTalking(false), 2600);
  };

  const at = stations.findIndex((s) => s.key === leaving);
  const facing = at < 0 ? 'b' : (['a', 'b', 'c', 'd'][at] ?? 'b');

  return (
    <div className="home">
      <div className="home__sky">
        <div className="home__sun" />
        <div className="home__cloud home__cloud--a" />
        <div className="home__cloud home__cloud--b" />
        <div className="home__cloud home__cloud--c" />
        <svg className="home__birds" viewBox="0 0 200 60" aria-hidden>
          <path d="M18 26c5-6 10-6 15 0M33 26c5-6 10-6 15 0M132 15c4-5 8-5 12 0M144 15c4-5 8-5 12 0M86 40c3-4 6-4 9 0M95 40c3-4 6-4 9 0" />
        </svg>
        <svg className="home__far" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden>
          <path d="M-20 300C90 168 210 132 340 214 430 270 470 300 470 300Z" fill="#cfe4d9" />
          <path d="M400 300c120-136 258-160 400-74 68 42 130 74 130 74Z" fill="#d8e7cf" />
        </svg>
        <div className="home__tree home__tree--a" />
        <div className="home__tree home__tree--b" />
        <div className="home__tree home__tree--c" />
        <div className="home__ground home__ground--far" />
        <div className="home__ground home__ground--near" />
      </div>

      {(['land', 'port'] as const).map((shape) => (
        <svg
          key={shape}
          className={`home__trail home__trail--${shape}`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden
        >
          {ROADS[shape].map((d, i) => (
            <g key={stations[i]?.key ?? i} data-done={stations[i]?.doneToday ? 'true' : undefined}>
              <path className="home__road" d={d} />
              <path className="home__roadline" d={d} />
            </g>
          ))}
        </svg>
      ))}

      <div className="home__signs">
        {stations.map((s, i) => {
          const Icon = ICONS[s.key] ?? IconPinyin;
          const side = ['a', 'b', 'c', 'd'][i] ?? 'a';
          return (
            <button
              key={s.key}
              type="button"
              className="sign"
              data-side={side}
              data-done={s.doneToday ? 'true' : undefined}
              data-resume={s.resume ? 'true' : undefined}
              disabled={!s.next}
              aria-label={s.next ? `${s.name}，${s.next}` : `${s.name}，都稳了`}
              onClick={() => pick(s)}
            >
              <span className="sign__flag" aria-hidden />
              <span className="sign__board">
                <span className="sign__icon">
                  <Icon />
                </span>
                <span className="sign__name">{s.name}</span>
                <span className="sign__sub">{s.next ?? '都稳了'}</span>
              </span>
              <span className="sign__post" aria-hidden />
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="home__bean"
        data-face={facing}
        onClick={greet}
        aria-label="听小土豆说"
      >
        {talking && (
          <span className="home__bubble" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        )}
        <Bean size={128} idle mood={leaving ? 'happy' : 'calm'} />
      </button>

      <button type="button" className="home__parents" onClick={onParents}>
        家长看目录
      </button>
    </div>
  );
}
