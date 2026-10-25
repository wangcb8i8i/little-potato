import { useEffect, useRef, useState } from 'react';
import { ensureVoices, getVoiceOptions, resetSpeechEngine, speechReport } from '@/speech/tts';
import { hasClip, playSequence } from '@/speech/clips';
import { speak } from '@/speech/tts';
import { daysSince, learnedUpTo, missedChars, summary, todayKey, type LearnState } from '@/learn/state';
import { PLANNED_CHARS,
  PLANNED_STATIONS,
  groupById,
  sessionAt,
  stationById,
} from '@/learn/content';
import { CHECK_NODES, type CheckNodeId } from '@/learn/checks';
import type { KindSwitches, Settings } from '@/learn/settings';

type Props = {
  state: LearnState;
  onBack: () => void;
  onChange: (next: LearnState | ((prev: LearnState) => LearnState)) => void;
  onReset: () => void;
  onStartCheck: (node: CheckNodeId) => void;
  onExtra: () => void;
};

const VOICE_TESTS: { label: string; clips: string[]; hint: string }[] = [
  { label: '数字调拼音', clips: ['ba1'], hint: '应读「八」' },
  { label: '整句题面', clips: ['盘子里有七个苹果，又放进来八个，一共有几个？'], hint: '应用题整句' },
  { label: '四声', clips: ['ma1', 'ma2', 'ma3', 'ma4'], hint: '妈 麻 马 骂' },
  { label: 'ü 的音', clips: ['lv4'], hint: '绿' },
  { label: '声母', clips: ['bo1', 'po1', 'mo1'], hint: '应读成音节' },
];

function when(date: string): string {
  if (!date) return '—';
  const days = daysSince(date);
  return days === 0 ? '今天' : days === 1 ? '昨天' : `${days} 天前`;
}

export function SummaryPage({ state, onBack, onChange, onReset, onStartCheck, onExtra }: Props) {
  const info = summary(state);
  const missed = missedChars(state);
  const doneTodayFull = state.history.some((h) => h.date === todayKey() && !h.partial);
  const learned = learnedUpTo(state);
  const [earlyNode, setEarlyNode] = useState<CheckNodeId | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => {
    void ensureVoices().then(() => setTick((n) => n + 1));
  }, []);
  const voices = getVoiceOptions();
  const speech = speechReport();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  function setSettings(patch: Partial<Settings>) {
    onChange((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }

  function setKind(key: keyof KindSwitches, value: boolean) {
    onChange((prev) => ({
      ...prev,
      settings: { ...prev.settings, kinds: { ...prev.settings.kinds, [key]: value } },
    }));
  }
  /** 节点 0 的摸底是内容量的唯一取数依据，没做过就先把这张卡放在最上面 */
  const hasBaseline = state.checks.some((check) => check.node === 0);

  function exportJson() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `小豆-进度-${state.sessionNo}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function importJson(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as LearnState;
        if (parsed && parsed.version === 3) onChange(parsed);
      } catch {
        // 文件不对就什么也不做，不覆盖已有进度
      }
    };
    reader.readAsText(file);
  }

  const leftChars = Math.max(0, PLANNED_CHARS - info.charCount);

  return (
    <div className="summary">
      <header className="summary__head">
        <button type="button" className="summary__back" onClick={onBack}>
          ← 返回
        </button>
        <h1 className="summary__title">家长</h1>
      </header>

      {!hasBaseline && (
        <section className="summary__card summary__start">
          <h2>第一次用：先做一次摸底</h2>
          <p className="summary__line">
            约 5 分钟，家长念题、孩子口答、家长点过或再练。摸底结果决定后面 {info.leftSessions}{' '}
            次课的内容量。
          </p>
          <button type="button" className="summary__primary" onClick={() => onStartCheck(0)}>
            开始摸底
          </button>
        </section>
      )}

      <section className="summary__stats">        <div>
          <span>
            {info.charCount}
            <em>/{PLANNED_CHARS}</em>
          </span>
          <small>已上学过的字</small>
        </div>
        <div>
          <span>
            {info.stationCount}
            <em>/{PLANNED_STATIONS}</em>
          </span>
          <small>拼音站</small>
        </div>
        <div>
          <span>
            {info.week.done}
            <em>次</em>
          </span>
          <small>
            这周 · 目标 {info.week.target} 次
            {info.week.met ? '（已达标）' : ''}
          </small>
        </div>
      </section>

      <p className="summary__line">
        还剩 {info.leftSessions} 次（约 {Math.ceil(info.leftSessions / 3)} 周）· 还有 {leftChars} 字没上 ·
        口算在「{info.nextNode}」
      </p>
      <p className="summary__line summary__preview">
        {(() => {
          const row = sessionAt(state.sessionNo);
          const py =
            row.py.kind === 'station'
              ? [
                  row.py.newStation && `新 ${stationById.get(row.py.newStation)?.title ?? ''}`,
                  row.py.reviewStation && `回顾 ${stationById.get(row.py.reviewStation)?.title ?? ''}`,
                ]
                  .filter(Boolean)
                  .join(' · ')
              : row.py.tier === 'two'
                ? '两拼混合'
                : row.py.tier === 'triple'
                  ? '三拼与整体认读'
                  : '陌生字拼读';
          const chars = [...row.newGroups, ...row.reviews]
            .map((id) => groupById.get(id)?.chars.join('') ?? '')
            .join(' ');
          return `下一次 拼音：${py || '—'}　识字：${chars || '—'}`;
        })()}
      </p>

      <section className="summary__card">
        <h2>要多念的字{missed.length > 0 && <em className="summary__count">{missed.length}</em>}</h2>
        {missed.length === 0 ? (
          <p className="summary__note">还没有答错的字。答错的字会自动挤进下一次的识字题里。</p>
        ) : (
          <>
            <p className="summary__line">
              答错了 {missed.length} 个字，每次课最多挑 2 个挤进复习位。下面这些陪他念一遍：
            </p>
            <ul className="summary__missed-list">
              {missed.slice(0, 12).map((item) => (
                <li key={item.ch}>
                  <b>{item.ch}</b>
                  <small>
                    错 {item.miss} 次 · {when(item.last)}
                  </small>
                </li>
              ))}
            </ul>
            {missed.length > 12 && (
              <p className="summary__note">还有 {missed.length - 12} 个，按错次排在后面。</p>
            )}
          </>
        )}
      </section>

      <section className="summary__card">
        <h2>阶段验收</h2>
        <ul className="summary__nodes">
          {CHECK_NODES.map((node) => {
            const record = state.checks.find((check) => check.node === node.id);
            const locked = node.at > learned;
            const armed = earlyNode === node.id;
            return (
              <li
                key={node.id}
                className={[record ? 'is-past' : '', locked ? 'is-locked' : ''].filter(Boolean).join(' ')}
              >
                <span className="summary__node-at">
                  {node.at === 0 ? '开始前' : `第 ${node.at} 次后`}
                </span>
                <strong>{node.title}</strong>
                <span className="summary__node-detail">
                  {record ? `${record.date} · 过 ${record.passed}/${record.total}` : node.detail}
                  {record && record.missed.length > 0 && (
                    <em className="summary__missed">需要再练：{record.missed.join(' ')}</em>
                  )}
                </span>
                <button
                  type="button"
                  className={armed ? 'summary__check-btn is-armed' : 'summary__check-btn'}
                  onClick={() => {
                    if (locked && !armed) {
                      setEarlyNode(node.id);
                      return;
                    }
                    onStartCheck(node.id);
                  }}
                >
                  {locked ? (armed ? '确认提前验收' : '还没到，提前验') : record ? '再验一次' : '开始验收'}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="summary__note">平时不验收；孩子做对对错都不打分、不排名。</p>
      </section>

      <section className="summary__card">
        <h2>节奏与难度</h2>
        <p className="summary__note">只改下一次出什么题，不改内容进度；下一次开课生效。</p>

        <div className="summary__knob">
          <span className="summary__knob-name">难度</span>
          <div className="summary__seg">
            {([['normal', '标准'], ['easy', '简单']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={state.settings.level === value ? 'is-on' : ''}
                onClick={() => setSettings({ level: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <small className="summary__knob-hint">
            {state.settings.level === 'easy'
              ? '选项少一个；不出拼合题、不出看字选图（这两类要同时想两件事）'
              : '四项选项，题型全出'}
          </small>
        </div>

        <div className="summary__knob">
          <span className="summary__knob-name">题量</span>
          <div className="summary__seg">
            {([['normal', '标准'], ['light', '轻']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={state.settings.load === value ? 'is-on' : ''}
                onClick={() => setSettings({ load: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <small className="summary__knob-hint">
            {state.settings.load === 'light'
              ? '口算十题降为六题，拼音八题降为五题，识字只走一半的组'
              : '口算十题、拼音八题、识字按计划走完当天的组'}
          </small>
        </div>

        <div className="summary__knob">
          <span className="summary__knob-name">复习</span>
          <div className="summary__seg">
            {([['normal', '标准'], ['more', '多复习']] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={state.settings.review === value ? 'is-on' : ''}
                onClick={() => setSettings({ review: value })}
              >
                {label}
              </button>
            ))}
          </div>
          <small className="summary__knob-hint">
            {state.settings.review === 'more'
              ? '识字多带一组旧字；答错的字最多抢四个复习位（标准是两个）'
              : '识字以新字为主，答错的字最多抢两个复习位'}
          </small>
        </div>

        <div className="summary__knob">
          <span className="summary__knob-name">题型</span>
          <div className="summary__toggles">
            {(
              [
                ['pyForm', '拼音 · 拼合'],
                ['pyPick', '拼音 · 听音选形'],
                ['pyTone', '拼音 · 声调'],
                ['charIcon', '识字 · 看字选图'],
              ] as [keyof KindSwitches, string][]
            ).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={state.settings.kinds[key]}
                  onChange={(event) => setKind(key, event.target.checked)}
                />
                {label}
              </label>
            ))}
          </div>
          <small className="summary__knob-hint">
            拼音三种全关时仍会保留「听音选形」，否则那一站是空的。简单档下拼合与看字选图不出，开关也不生效。
          </small>
        </div>
      </section>

      <section className="summary__card">
        <h2>设置</h2>
        <div className="summary__row">
          <button type="button" onClick={onExtra} disabled={!doneTodayFull}>
            {doneTodayFull ? '今天再加练一次' : '今天还没做过'}
          </button>
        </div>
        <label className="summary__field">
          <span>朗读声音</span>
          <select
            value={state.voiceUri ?? ''}
            onChange={(event) => onChange({ ...state, voiceUri: event.target.value || null })}
          >
            <option value="">自动</option>
            {voices.map((voice) => (
              <option key={voice.uri} value={voice.uri}>
                {voice.label}
              </option>
            ))}
          </select>
        </label>
        <label className="summary__field summary__field--row">
          <span>提示音</span>
          <input
            type="checkbox"
            checked={!state.muted}
            onChange={(event) => onChange({ ...state, muted: !event.target.checked })}
          />
        </label>
      </section>

      <details className="summary__card summary__details">
        <summary>声音自检（点开）</summary>
        <ul className="summary__check">
          <li>
            内容的读音：<strong>预生成音频</strong>（拼音、汉字、固定句式都不依赖浏览器语音引擎）
          </li>
          <li>
            浏览器语音合成（只用于兜底）：<strong>{speech.supported ? '可用' : '不可用'}</strong>
          </li>
          <li>
            找到中文语音：<strong>{speech.chineseVoices.length}</strong> 个
            {speech.chineseVoices.length === 0 && '（系统里没有中文语音，需要先安装）'}
          </li>
          <li>
            当前使用：<strong>{speech.chosen ?? '默认（未指定）'}</strong>
          </li>
          <li>
            上一次朗读：<strong>{speech.lastText ?? '还没有'}</strong>
            {speech.lastText && (speech.started > 0 ? '（已开始播放）' : '（没有开始播放）')}
          </li>
          {speech.lastError && (
            <li>
              最近一次错误：<strong className="summary__error">{speech.lastError}</strong>
            </li>
          )}
        </ul>
        <div className="summary__row">
          <button
            type="button"
            onClick={() => {
              resetSpeechEngine();
              setTick((n) => n + 1);
            }}
          >
            复位语音引擎（兜底用）
          </button>
          <button
            type="button"
            onClick={() => speak('引擎测试', { voiceUri: state.voiceUri, muted: state.muted })}
          >
            测引擎（不走音频文件）
          </button>
          {VOICE_TESTS.map((test) => (
            <button
              key={test.label}
              type="button"
              onClick={() =>
                playSequence(test.clips, { voiceUri: state.voiceUri, muted: state.muted, rate: 0.85 })
              }
            >
              {test.label}
              {test.clips.every(hasClip) ? '' : '（缺音频）'}
            </button>
          ))}
        </div>
        <p className="summary__note">
          括号里是「应该听到什么」。点按钮仍然没声音，请打开 <code>/speech-test.html</code>（独立诊断页，不走 React），它能区分是系统问题还是应用问题。
        </p>
      </details>

      <section className="summary__card">
        <h2>进度数据</h2>
        <div className="summary__row">
          <button type="button" onClick={exportJson}>
            导出 JSON
          </button>
          <button type="button" onClick={() => fileRef.current?.click()}>
            导入 JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) importJson(file);
            }}
          />
        </div>
        {confirmReset ? (
          <div className="summary__row">
            <span>会清空全部记录，确定？</span>
            <button type="button" onClick={onReset}>
              确定清空
            </button>
            <button type="button" onClick={() => setConfirmReset(false)}>
              算了
            </button>
          </div>
        ) : (
          <button type="button" className="summary__danger" onClick={() => setConfirmReset(true)}>
            清空学习进度
          </button>
        )}
      </section>

      <section className="summary__card">
        <h2>最近记录</h2>
        {state.history.length === 0 ? (
          <p className="summary__note">还没有记录。</p>
        ) : (
          <ul className="summary__history">
            {[...state.history]
              .reverse()
              .slice(0, 8)
              .map((h) => (
                <li key={h.n}>
                  第 {h.n} 次 · {h.date} · {Math.max(1, Math.round(h.seconds / 60))} 分钟 · 对 {h.correct}
                  {h.wrong > 0 ? ` · 重试 ${h.wrong}` : ''}
                  {h.partial ? ' · 中途退出' : ''}
                </li>
              ))}
          </ul>
        )}
      </section>
    </div>
  );
}
