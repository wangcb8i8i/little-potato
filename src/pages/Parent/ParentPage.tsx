import { useState } from 'react';
import type { Progress, Settings } from '@/types';
import { getEncouragement } from '@/engine/encouragement';
import { getStats } from '@/engine/stats';
import { unitProgress } from '@/engine/units';
import { units } from '@/content';
import { ParentDashboard } from './ParentDashboard';
import { ParentGate } from './ParentGate';

type Props = {
  progress: Progress;
  onBack: () => void;
  onSettingsChange: (settings: Settings) => void;
  onImport: (progress: Progress) => void;
  onReset: () => void;
};

export function ParentPage(props: Props) {
  const [passed, setPassed] = useState(false);

  if (!passed) {
    return <ParentGate onPass={() => setPassed(true)} onBack={props.onBack} />;
  }

  const stats = getStats(props.progress);
  const route = unitProgress(units, props.progress);

  return (
    <ParentDashboard
      progress={props.progress}
      stats={stats}
      route={route}
      encouragement={getEncouragement(stats)}
      onBack={props.onBack}
      onSettingsChange={props.onSettingsChange}
      onImport={props.onImport}
      onReset={props.onReset}
    />
  );
}
