import { useEffect, useRef, useState } from 'react';
import { Bean } from '@/components/Bean';
import { playOrSpeak } from '@/speech/clips';

/** 一站：孩子只看图标与「走过没」。关名只进 aria-label 与家长目录 */
export type HomeStation = {
  key: string;
  name: string;
  /** 牌面上的图标认哪一样：拼音 / 识字 / 英语 / 算术 */
  icon: string;
  /** 这一科下一个该做的关名；null = 这一科已经都稳了 */
  next: string | null;
  doneToday: boolean;
  resume: boolean;
};

const GREETING = '小土豆在这儿，我们开始吧';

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
  onRead: () => void;
  onParents: () => void;
};

export function HomePage({ stations, onPick, onRead, onParents }: Props) {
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

      <div className="home__signs">
        {stations.map((s, i) => {
          const Icon = ICONS[s.icon] ?? IconPinyin;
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
              <span className="sign__board">
                <span className="sign__icon">
                  <Icon />
                </span>
                <span className="sign__name">{s.name}</span>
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
        <Bean size={150} idle mood={leaving ? 'happy' : 'calm'} />
      </button>

      {/* 草地上摊着一本书：它是这个场上唯一没有名字的东西，也不是一站 */}
      <button type="button" className="home__book" onClick={onRead} aria-label="读一读">
        <svg viewBox="0 0 64 44" aria-hidden>
          {/* 封底比纸页低一点点：露出一道褐边，它才是一本摊开的书，而不是一张白纸 */}
          <path
            d="M2 13.5c10-5 22-4.5 30 1.5 8-6 20-6.5 30-1.5v22c-10-5-22-5-30 1-8-6-20-6-30-1z"
            fill="#c9a06a"
          />
          <path
            d="M2 10.5c10-5 22-4.5 30 1.5 8-6 20-6.5 30-1.5v22c-10-5-22-5-30 1-8-6-20-6-30-1z"
            fill="#fffdf6"
          />
          <path d="M32 12v22" stroke="#e0d3b6" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M9 18h15M9 23.5h11M40 18h15M44 23.5h11"
            stroke="#eadfc6"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>

      {/* 大人那一侧的门：右上角，一小片纸。它不是给孩子看的，所以不摆在路上 */}
      <button type="button" className="home__parents" onClick={onParents} aria-label="家长看目录">
        大人
      </button>
    </div>
  );
}
