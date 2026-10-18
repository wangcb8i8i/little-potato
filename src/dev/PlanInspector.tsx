import { useState } from 'react';
import type { MicroTask, PlanMode, Progress, TaskState, TodayPlan } from '@/types';
import { getAllTasks } from '@/content/queue';
import { contentIssues } from '@/content';
import { validateLibrary } from '@/content/validate';
import { isMicroTask } from '@/content/schema';
import { isChoiceStep } from '@/types';
import { validateTask } from '@/content/validate';
import { addDays, createTaskState, recordResult } from '@/engine/mastery';
import { planFor } from '@/engine/todayPlan';
import { unitProgress } from '@/engine/units';
import { units } from '@/content';
import { todayKey } from '@/storage/progress';

type Expect = {
  mode: PlanMode;
  familiar: '—' | '有';
  fresh: '—' | '有';
  choices: number;
};

type Scenario = {
  key: string;
  label: string;
  build: (today: string, ids: string[], library: MicroTask[]) => Progress;
  expect: Expect;
};

function state(overrides: Partial<TaskState> = {}): TaskState {
  return {
    level: 1,
    passes: [],
    fails: 0,
    dueAt: null,
    lastSeenDate: null,
    helpCount: 0,
    graduatedAt: null,
    ...overrides,
  };
}

function sample(tasks: Record<string, TaskState>): Progress {
  return {
    version: 2,
    onboarded: true,
    child: { name: '场景' },
    settings: {
      muted: true,
      voiceUri: null,
      rate: 0.9,
      reducedMotion: false,
      reducedSound: false,
      highContrast: false,
      largeText: false,
    },
    startedDate: null,
    visitDates: [],
    tasks,
    todayPlan: null,
    collectedRewardIds: [],
  };
}

function migrated(ids: string[]): Record<string, TaskState> {
  const tasks: Record<string, TaskState> = {};
  for (const id of ids) tasks[id] = state({ passes: [2] });
  return tasks;
}

function graduated(ids: string[], today: string): Record<string, TaskState> {
  const tasks: Record<string, TaskState> = {};
  for (const id of ids) tasks[id] = state({ passes: [2], graduatedAt: today });
  return tasks;
}

const scenarios: Scenario[] = [
  {
    key: 'fresh',
    label: '1 全新',
    build: () => sample({}),
    expect: { mode: 'thin', familiar: '—', fresh: '有', choices: 0 },
  },
  {
    key: 'maxed',
    label: '2 迁移态（扩档后回池）',
    build: (_today, ids) => sample(migrated(ids)),
    expect: { mode: 'thin', familiar: '有', fresh: '—', choices: 2 },
  },
  {
    key: 'due-today',
    label: '3 今天到期',
    build: (today, ids) =>
      sample({
        [ids[0]]: state({ passes: [1], dueAt: today }),
        ...graduated(ids.slice(3), today),
      }),
    expect: { mode: 'normal', familiar: '有', fresh: '有', choices: 3 },
  },
  {
    key: 'overdue',
    label: '4 已过期',
    build: (today, ids) =>
      sample({
        [ids[0]]: state({ passes: [1], dueAt: addDays(today, -1) }),
        ...graduated(ids.slice(3), today),
      }),
    expect: { mode: 'normal', familiar: '有', fresh: '有', choices: 3 },
  },
  {
    key: 'graduated',
    label: '5 全毕业',
    build: (today, ids) => sample(graduated(ids, today)),
    expect: { mode: 'free', familiar: '—', fresh: '—', choices: 3 },
  },
  {
    key: 'stable',
    label: '6 刷新前后',
    build: () => sample({}),
    expect: { mode: 'thin', familiar: '—', fresh: '有', choices: 0 },
  },
];

type Check = { label: string; ok: boolean; detail: string };

function clone(task: MicroTask): MicroTask {
  return JSON.parse(JSON.stringify(task)) as MicroTask;
}

function contentChecks(): Check[] {
  const base = getAllTasks().find((task) => task.levels.length > 1);
  if (!base) return [{ label: 'E1–E5', ok: false, detail: '缺少多档样板任务' }];
  const checks: Check[] = [];
  const rules = (task: MicroTask) => validateTask(task).map((issue) => issue.rule);

  const brokenLevels = clone(base);
  brokenLevels.levels[1].level = 3;
  checks.push({
    label: 'E1 档位不连续',
    ok: isMicroTask(brokenLevels) === false,
    detail: '结构校验应判为非法',
  });

  const dupId = clone(base);
  dupId.levels[0].steps[1].id = dupId.levels[0].steps[0].id;
  checks.push({
    label: 'E2 步骤 id 重复',
    ok: rules(dupId).includes('E2'),
    detail: rules(dupId).join(',') || '无',
  });

  const noIcon = clone(base);
  noIcon.tags.primary = 'math';
  delete noIcon.kind;
  const noIconStep = noIcon.levels.find((level) => level.level === 2)!.steps[0];
  if (isChoiceStep(noIconStep)) {
    noIconStep.options = noIconStep.options.map((option) => ({
      id: option.id,
      label: '东西',
    }));
  }
  checks.push({
    label: 'E3 选项缺图标且非数字',
    ok: rules(noIcon).includes('E3'),
    detail: rules(noIcon).join(',') || '无',
  });

  const praise = clone(base);
  praise.levels[0].steps[0].feedbackCorrect = '你真棒！';
  checks.push({
    label: 'E4 通用表扬',
    ok: rules(praise).includes('E4'),
    detail: rules(praise).join(',') || '无',
  });

  const leak = clone(base);
  const leakStep = leak.levels.find((level) => level.level === 2)!.steps[0];
  if (isChoiceStep(leakStep)) {
    const answer = leakStep.options.find(
      (option) => option.id === leakStep.correctOptionId
    );
    if (answer) leakStep.prompt = `哪个是${answer.label}？`;
  }
  checks.push({
    label: 'E5 档 2 题干念出答案',
    ok: rules(leak).includes('E5'),
    detail: rules(leak).join(',') || '无',
  });

  return checks;
}

function masteryChecks(): Check[] {
  const d1 = '2026-10-18';
  const d2 = '2026-10-19';
  const checks: Check[] = [];

  let up = createTaskState();
  up = recordResult(up, { today: d1, independent: true, maxLevel: 4 });
  const afterFirst = up.passes[0];
  up = recordResult(up, { today: d2, independent: true, maxLevel: 4 });
  checks.push({
    label: '升档：跨天两次独立 → 档 2',
    ok: afterFirst === 1 && up.level === 2 && up.passes[0] === 2 && up.dueAt === addDays(d2, 3),
    detail: `level=${up.level} passes=${JSON.stringify(up.passes)} dueAt=${up.dueAt}`,
  });

  let sameDay = createTaskState();
  sameDay = recordResult(sameDay, { today: d1, independent: true, maxLevel: 4 });
  sameDay = recordResult(sameDay, { today: d1, independent: true, maxLevel: 4 });
  checks.push({
    label: '同天不重复：一天做两次只算一次',
    ok: sameDay.passes[0] === 1,
    detail: `passes=${JSON.stringify(sameDay.passes)}`,
  });

  let down = { ...createTaskState(), level: 2, passes: [2, 1] };
  down = recordResult(down, { today: d1, independent: false, maxLevel: 4 });
  down = recordResult(down, { today: d1, independent: false, maxLevel: 4 });
  checks.push({
    label: '降档：连续两次未独立 → 回档 1',
    ok: down.level === 1 && down.passes[0] === 0,
    detail: `level=${down.level} passes=${JSON.stringify(down.passes)}`,
  });

  let grad = { ...createTaskState(), level: 4, passes: [2, 2, 2, 0] };
  grad = recordResult(grad, { today: d1, independent: true, maxLevel: 4 });
  grad = recordResult(grad, { today: d2, independent: true, maxLevel: 4 });
  checks.push({
    label: '毕业：档 4 跨天两次独立',
    ok: grad.graduatedAt === d2 && grad.dueAt === null,
    detail: `graduatedAt=${grad.graduatedAt}`,
  });

  return checks;
}

function describe(plan: TodayPlan) {
  return {
    mode: plan.mode,
    familiar: plan.familiarTaskId ? '有' : '—',
    fresh: plan.newTaskId ? '有' : '—',
    choices: plan.choices.length,
  };
}

export function PlanInspector({ progress }: { progress: Progress }) {
  const [active, setActive] = useState<string | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const library = getAllTasks();
  const ids = library.map((task) => task.id);
  const today = todayKey();
  const route = unitProgress(units, progress);

  const scenario = scenarios.find((item) => item.key === active);
  let plan: TodayPlan | null = null;
  let stable: boolean | null = null;

  if (scenario) {
    const built = scenario.build(today, ids, library);
    plan = planFor(built, today, units);
    if (scenario.key === 'stable') {
      const again = planFor({ ...built, todayPlan: plan }, today, units);
      stable = JSON.stringify(again) === JSON.stringify(plan);
    }
  }

  const actual = plan ? describe(plan) : null;
  const pass =
    actual && scenario
      ? actual.mode === scenario.expect.mode &&
        actual.familiar === scenario.expect.familiar &&
        actual.fresh === scenario.expect.fresh &&
        actual.choices === scenario.expect.choices
      : null;

  const passed = checks?.filter((item) => item.ok).length ?? 0;
  const libraryIssues = validateLibrary(library);
  const libraryErrors = libraryIssues.filter((issue) => issue.level === 'error').length;
  const libraryWarns = libraryIssues.filter((issue) => issue.level === 'warn').length;

  return (
    <div
      style={{
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 12,
        zIndex: 9999,
        background: 'rgba(255,255,255,0.97)',
        border: '2px solid #f0dfc4',
        borderRadius: 16,
        padding: 12,
        fontFamily: 'ui-monospace, monospace',
        fontSize: 12,
        color: '#3d3226',
        boxShadow: '0 12px 32px rgba(61,50,38,0.18)',
        textAlign: 'left',
        maxHeight: '46vh',
        overflow: 'auto',
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 8 }}>
        开发自检 · 当前单元 {route ? `${route.unit.title} ${route.done}/${route.total}` : '全部毕业'} ·
        真实状态：计划 {progress.todayPlan ? '有' : '无'} · 已记录任务{' '}
        {Object.keys(progress.tasks).length} 个 · 内容 error {libraryErrors} / warn{' '}
        {libraryWarns}
        {contentIssues.length > 0 ? '（控制台有详情）' : ''}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {scenarios.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setActive(item.key)}
            style={{
              padding: '6px 10px',
              borderRadius: 8,
              border: '1px solid #f0dfc4',
              background: active === item.key ? '#ffb84d' : '#fff',
              cursor: 'pointer',
              fontFamily: 'inherit',
              fontSize: 12,
            }}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setChecks([...contentChecks(), ...masteryChecks()])}
          style={{
            padding: '6px 10px',
            borderRadius: 8,
            border: '1px solid #f0dfc4',
            background: '#6dd3b0',
            cursor: 'pointer',
            fontFamily: 'inherit',
            fontSize: 12,
          }}
        >
          运行自检
        </button>
      </div>

      {scenario && plan && actual && (
        <div style={{ lineHeight: 1.7 }}>
          <div>
            模式 {actual.mode}（预期 {scenario.expect.mode}）· 熟 {actual.familiar}（预期{' '}
            {scenario.expect.familiar}）· 新 {actual.fresh}（预期 {scenario.expect.fresh}）· 自选{' '}
            {actual.choices} 个（预期 {scenario.expect.choices}）
            {stable !== null && ` · 刷新一致 ${stable ? '是' : '否'}`}
          </div>
          <div style={{ fontWeight: 700, color: pass && stable !== false ? '#1a7f37' : '#b91c1c' }}>
            {pass && stable !== false ? '✓ 与预期一致' : '✗ 与预期不符'}
          </div>
          <div style={{ color: '#8a7b68' }}>
            熟 {plan.familiarTaskId ?? '—'} · 新 {plan.newTaskId ?? '—'} · 自选{' '}
            {plan.choices.join(', ') || '—'}
          </div>
        </div>
      )}

      {checks && (
        <div style={{ marginTop: 8, lineHeight: 1.7 }}>
          <div style={{ fontWeight: 700, color: passed === checks.length ? '#1a7f37' : '#b91c1c' }}>
            自检 {passed}/{checks.length}
          </div>
          {checks.map((item) => (
            <div key={item.label} style={{ color: item.ok ? '#1a7f37' : '#b91c1c' }}>
              {item.ok ? '✓' : '✗'} {item.label}
              {!item.ok && ` — ${item.detail}`}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
