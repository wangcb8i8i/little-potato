import { useMemo, useState } from 'react';
import { Bean } from '@/components/Bean';
import { Pic } from '@/components/Pics';
import { EN_LEVELS } from '@/learn/enLesson';
import { playOrSpeak, stopAudio } from '@/speech/clips';
import '@/pages/EnProto/enproto.css';

const level = (id: string) => EN_LEVELS.find((l) => l.id === id)!;
const phrase = (levelId: string, text: string) => level(levelId).phrases.find((p) => p.text === text)!;

/** 指一张图：四张牌分别差颜色 / 个数 / 物体——不听整句就分不出来 */
const PICK = {
  target: 'two green apples',
  options: ['two green apples', 'two red apples', 'three green apples', 'two green cakes'],
};

/** 摆几个：题面只有一个苹果，听的是「几个」 */
const PLACE = { unit: 'a green apple', answer: 3, speak: 'three green apples' };

/** 点读页：三句，中间那一句小豆会念错（差一个颜色） */
const READ = [
  { text: 'two green apples', wrong: null as string | null },
  { text: 'three red apples', wrong: 'three green apples' },
  { text: 'two red cakes', wrong: null as string | null },
];

const STEPS = ['教一句', '指一张', '摆几个', '认字母', '点读页'] as const;

function Ear({ onTap }: { onTap: () => void }) {
  return (
    <button type="button" className="ep__ear" onClick={onTap} aria-label="再听一遍">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
        <path
          d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}

function Tick() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden>
      <path
        d="M12 34l13 13 27-30"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function EnProto() {
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [placed, setPlaced] = useState(0);
  const [letter, setLetter] = useState<string | null>(null);
  const [heard, setHeard] = useState<string[]>([]);
  const [caught, setCaught] = useState<string[]>([]);

  const pickPhrases = useMemo(() => PICK.options.map((t) => phrase('en-food-count', t)), []);
  const target = useMemo(() => phrase('en-food-count', PICK.target), []);
  const unit = useMemo(() => phrase('en-food-color', PLACE.unit), []);
  const readRows = useMemo(() => READ.map((row) => ({ ...row, phrase: phrase('en-food-count', row.text) })), []);

  const say = (text: string) => playOrSpeak(text);
  const go = (next: number) => {
    stopAudio();
    setStep(next);
    setPicked(null);
    setPlaced(0);
    setLetter(null);
  };

  return (
    <div className="ep">
      <div className="ep__sky-line" />
      <div className="ep__grass" />

      <div className="ep__paper">
        {step === 0 && (
          <>
            <div className="ep__line">
              <Ear onTap={() => say('先看一遍，听它说')} />
              先看一遍，听它说
            </div>
            <div className="ep__stage">
              <div className="ep__teach">
                <button
                  type="button"
                  className="ep__teach-pic"
                  onClick={() => say('a red apple')}
                  aria-label="再听一遍 a red apple"
                >
                  <Pic phrase={phrase('en-food-color', 'a red apple')} />
                </button>
                <span className="ep__phrase">a red apple</span>
              </div>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="ep__line">
              <Ear onTap={() => say('听一听，是哪一张')} />
              听一听，是哪一张
            </div>
            <div className="ep__stage">
              <div className="ep__grid">
                {pickPhrases.map((p) => {
                  const mark = picked === p.text ? (p.text === target.text ? 'is-right' : 'is-wrong') : '';
                  return (
                    <button
                      key={p.text}
                      type="button"
                      className={`ep__card ${mark}`}
                      onClick={() => {
                        setPicked(p.text);
                        say(p.text === target.text ? '对了' : '颜色不对');
                      }}
                      aria-label={p.text}
                    >
                      <span className="ep__pic">
                        <Pic phrase={p} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="ep__line">
              <Ear onTap={() => say(PLACE.speak)} />
              听到几个，就摆几个
            </div>
            <div className="ep__stage">
              <div className="ep__place">
                <button
                  type="button"
                  className="ep__unit"
                  onClick={() => {
                    setPlaced(placed + 1);
                    say(PLACE.speak);
                  }}
                  aria-label="多摆一个"
                >
                  <Pic phrase={unit} />
                </button>
                <div className="ep__shelf">
                  {Array.from({ length: placed }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className="ep__placed"
                      onClick={() => setPlaced(i)}
                      aria-label={`拿掉第 ${i + 1} 个`}
                    >
                      <Pic phrase={unit} />
                    </button>
                  ))}
                  {placed === 0 && <span className="ep__hintline" />}
                </div>
              </div>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="ep__line">
              <Ear onTap={() => say('听一听，是哪一个字母')} />
              听一听，是哪一个字母
            </div>
            <div className="ep__stage">
              <div className="ep__letters">
                {['a', 'e', 'o', 'u'].map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`ep__letter ${letter === l ? (l === 'a' ? 'is-right' : 'is-wrong') : ''}`}
                    onClick={() => {
                      setLetter(l);
                      say(l === 'a' ? '对了' : '再试一次');
                    }}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <div className="ep__line">
              <Ear onTap={() => say('有一句它念错了，再点一次它就改口')} />
              有一句它念错了
            </div>
            <div className="ep__stage">
              <div className="ep__read">
                {readRows.map((row) => {
                  const isCaught = caught.includes(row.text);
                  const isHeard = heard.includes(row.text);
                  return (
                    <button
                      key={row.text}
                      type="button"
                      className={`ep__row ${isHeard ? 'is-heard' : ''}`}
                      onClick={() => {
                        if (row.wrong && !isCaught) {
                          say(row.wrong);
                          setCaught((list) => [...list, row.text]);
                          return;
                        }
                        say(row.text);
                        setHeard((list) => (list.includes(row.text) ? list : [...list, row.text]));
                      }}
                    >
                      <Pic phrase={row.phrase} />
                      <span className="ep__row-line">{row.text}</span>
                      <span className="ep__tick">
                        <Tick />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      <div className="ep__bean">
        <Bean size={116} mood={step === 4 && caught.length ? 'grin' : 'calm'} idle />
      </div>

      <div className="ep__walk">
        {STEPS.map((name, i) => (
          <button key={name} type="button" className={i === step ? 'is-on' : ''} onClick={() => go(i)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
