import { Button } from '@/components/common/Button';
import type { Progress, Settings, StatsSummary } from '@/types';
import type { UnitProgress } from '@/engine/units';
import { AbilityProgress } from './AbilityProgress';
import { DataSection } from './DataSection';
import { EncouragementCard } from './EncouragementCard';
import { PrivacyNote } from './PrivacyNote';
import { UnitRoute } from './UnitRoute';
import { SettingsSection } from './SettingsSection';

type Props = {
  progress: Progress;
  stats: StatsSummary;
  route: UnitProgress | null;
  encouragement: string;
  onBack: () => void;
  onSettingsChange: (settings: Settings) => void;
  onImport: (progress: Progress) => void;
  onReset: () => void;
};

export function ParentDashboard({
  progress,
  stats,
  route,
  encouragement,
  onBack,
  onSettingsChange,
  onImport,
  onReset,
}: Props) {
  return (
    <div className="parent-page">
      <div className="parent-header">
        <Button variant="ghost" onClick={onBack}>
          ← 返回首页
        </Button>
        <h1 className="headline">小勇士的入学准备</h1>
      </div>

      <div className="summary-grid">
        <div className="summary-card">
          <span className="summary-value">{stats.completedDays}</span>
          <span className="summary-label">完成天数</span>
        </div>
        <div className="summary-card">
          <span className="summary-value">{stats.totalCompleted}</span>
          <span className="summary-label">累计完成</span>
        </div>
        <div className="summary-card">
          <span className="summary-value">{stats.remaining}</span>
          <span className="summary-label">剩余任务</span>
        </div>
      </div>

      {route && <UnitRoute route={route} />}

      <section className="parent-card">
        <h2 className="parent-card__title">能力准备</h2>
        <div className="ability-list">
          {stats.abilities.map((stat) => (
            <AbilityProgress key={stat.tag} stat={stat} />
          ))}
        </div>
        <p className="note">这里显示相关任务的完成数，不是评分。</p>
      </section>

      <EncouragementCard text={encouragement} />

      <DataSection
        progress={progress}
        onImport={onImport}
        onReset={onReset}
      />

      <SettingsSection
        name={progress.child.name}
        settings={progress.settings}
        onChange={onSettingsChange}
      />

      <PrivacyNote />
    </div>
  );
}
