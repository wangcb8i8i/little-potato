import { useEffect, useState } from 'react';
import { Button } from '@/components/common/Button';
import { getVoiceOptions, onVoicesChanged, speak } from '@/speech/tts';
import type { Settings } from '@/types';

type Props = {
  name: string;
  settings: Settings;
  onChange: (settings: Settings) => void;
};

export function SettingsSection({ name, settings, onChange }: Props) {
  const [voices, setVoices] = useState(getVoiceOptions());

  useEffect(
    () => onVoicesChanged(() => setVoices(getVoiceOptions())),
    []
  );

  function update(patch: Partial<Settings>) {
    onChange({ ...settings, ...patch });
  }

  return (
    <section className="parent-card">
      <h2 className="parent-card__title">语音与显示</h2>

      <div className="setting-row">
        <span>音色</span>
        <select
          className="select-input"
          value={settings.voiceUri ?? ''}
          onChange={(event) =>
            update({ voiceUri: event.target.value || null })
          }
        >
          <option value="">系统默认</option>
          {voices.map((voice) => (
            <option key={voice.uri} value={voice.uri}>
              {voice.label}
            </option>
          ))}
        </select>
      </div>

      <div className="setting-row">
        <span>语速</span>
        <div className="button-row">
          <Button
            variant={settings.rate === 0.8 ? 'primary' : 'secondary'}
            onClick={() => update({ rate: 0.8 })}
          >
            慢
          </Button>
          <Button
            variant={settings.rate === 0.9 ? 'primary' : 'secondary'}
            onClick={() => update({ rate: 0.9 })}
          >
            正常
          </Button>
        </div>
      </div>

      <div className="setting-row">
        <span>试听</span>
        <Button
          variant="secondary"
          onClick={() =>
            speak(`你好，${name}。我们一起准备上小学。`, settings)
          }
        >
          试听语音
        </Button>
      </div>

      <div className="setting-row">
        <span>静音</span>
        <input
          type="checkbox"
          checked={settings.muted}
          onChange={(event) => update({ muted: event.target.checked })}
        />
      </div>

      <div className="setting-row">
        <span>降低动画</span>
        <input
          type="checkbox"
          checked={settings.reducedMotion}
          onChange={(event) =>
            update({ reducedMotion: event.target.checked })
          }
        />
      </div>

      <div className="setting-row">
        <span>减少音效</span>
        <input
          type="checkbox"
          checked={settings.reducedSound}
          onChange={(event) =>
            update({ reducedSound: event.target.checked })
          }
        />
      </div>

      <div className="setting-row">
        <span>高对比度</span>
        <input
          type="checkbox"
          checked={settings.highContrast}
          onChange={(event) =>
            update({ highContrast: event.target.checked })
          }
        />
      </div>

      <div className="setting-row">
        <span>大字号</span>
        <input
          type="checkbox"
          checked={settings.largeText}
          onChange={(event) => update({ largeText: event.target.checked })}
        />
      </div>
    </section>
  );
}
