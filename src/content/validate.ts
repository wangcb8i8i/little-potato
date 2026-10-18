import { isChoiceStep } from '@/types';
import type { MicroTask, TaskStep, Unit } from '@/types';

export type IssueLevel = 'error' | 'warn';

export type Issue = {
  level: IssueLevel;
  rule: string;
  taskId: string;
  detail: string;
};

/** 通用表扬：没有告诉孩子"做对了什么" */
const GENERIC_PRAISE = ['真棒', '真仔细', '真厉害', '太棒了', '棒极了', '你真聪明'];

function isNumeric(label: string): boolean {
  return /^[0-9]+$/.test(label.trim());
}

type AnswerItem = { id: string; label: string; icon?: string };

function answerItemsOf(step: TaskStep): AnswerItem[] {
  if (isChoiceStep(step)) {
    return step.options.map((option) => ({
      id: option.id,
      label: option.label,
      icon: option.icon,
    }));
  }
  if (step.kind === 'classify') return step.cards;
  if (step.kind === 'order') return step.cards;
  return [...step.left, ...step.right];
}

function correctLabels(step: TaskStep): string[] {
  if (isChoiceStep(step)) {
    return step.options
      .filter((option) => option.id === step.correctOptionId)
      .map((option) => option.label);
  }
  if (step.kind === 'classify') return step.cards.map((card) => card.label);
  if (step.kind === 'order') return step.cards.map((card) => card.label);
  return [...step.left, ...step.right].map((item) => item.label);
}

/** 只看最后一个句子——指令部分允许出现答案，问句部分不允许 */
function trailingQuestion(prompt: string): string {
  const parts = prompt.split(/[。！？]/).filter((part) => part.trim().length > 0);
  return parts[parts.length - 1] ?? prompt;
}

function duplicateLabels(items: AnswerItem[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const item of items) {
    if (seen.has(item.label)) dupes.add(item.label);
    seen.add(item.label);
  }
  return [...dupes];
}

function checkStep(
  task: MicroTask,
  step: TaskStep,
  level: number,
  where: string
): Issue[] {
  const issues: Issue[] = [];
  const literacy = task.kind === 'literacy';
  const items = answerItemsOf(step);

  if (!literacy) {
    const bad = items.filter((item) => !item.icon && !isNumeric(item.label));
    if (bad.length > 0) {
      issues.push({
        level: 'error',
        rule: 'E3',
        taskId: task.id,
        detail: `${where}：作答卡片缺图标且非数字（${bad.map((item) => item.label).join('、')}）`,
      });
    }
  }

  const praise = GENERIC_PRAISE.find((word) => step.feedbackCorrect.includes(word));
  if (praise) {
    issues.push({
      level: 'error',
      rule: 'E4',
      taskId: task.id,
      detail: `${where}：答对反馈是通用表扬（${praise}）`,
    });
  }

  if (!literacy && level >= 2) {
    const tail = trailingQuestion(step.prompt);
    const leaked = correctLabels(step).filter(
      (label) => label.length >= 2 && tail.includes(label)
    );
    if (leaked.length > 0) {
      issues.push({
        level: 'error',
        rule: 'E5',
        taskId: task.id,
        detail: `${where}：题干问句里出现了答案「${leaked.join('、')}」`,
      });
    }
  }

  if (step.kind === 'classify') {
    const dupes = duplicateLabels(step.cards);
    if (dupes.length > 0) {
      issues.push({
        level: 'error',
        rule: 'E6',
        taskId: task.id,
        detail: `${where}：待分类卡片重名（${dupes.join('、')}）`,
      });
    }
  }

  if (step.kind === 'order') {
    const dupes = duplicateLabels(step.cards);
    if (dupes.length > 0) {
      issues.push({
        level: 'error',
        rule: 'E7',
        taskId: task.id,
        detail: `${where}：待排序卡片重名（${dupes.join('、')}）`,
      });
    }
  }

  if (step.kind === 'pair') {
    const leftDupes = duplicateLabels(step.left);
    const rightDupes = duplicateLabels(step.right);
    if (leftDupes.length > 0 || rightDupes.length > 0) {
      issues.push({
        level: 'error',
        rule: 'E8',
        taskId: task.id,
        detail: `${where}：配对项重名（左：${leftDupes.join('、') || '无'}；右：${rightDupes.join('、') || '无'}）`,
      });
    }
  }

  return issues;
}

export function validateTask(task: MicroTask): Issue[] {
  const issues: Issue[] = [];

  if (task.levels.length < 2) {
    issues.push({
      level: 'warn',
      rule: 'W1',
      taskId: task.id,
      detail: '只有 1 档，待扩产',
    });
  }

  const ids = new Set<string>();
  task.levels.forEach((level) => {
    level.steps.forEach((step, index) => {
      const where = `档 ${level.level} 第 ${index + 1} 步`;
      if (ids.has(step.id)) {
        issues.push({
          level: 'error',
          rule: 'E2',
          taskId: task.id,
          detail: `${where}：步骤 id 重复（${step.id}）`,
        });
      }
      ids.add(step.id);
      issues.push(...checkStep(task, step, level.level, where));
    });
  });

  return issues;
}

export function validateLibrary(tasks: MicroTask[]): Issue[] {
  return tasks.flatMap((task) => validateTask(task));
}

export function validateUnits(units: Unit[]): Issue[] {
  const issues: Issue[] = [];
  const unitOrders = new Set<number>();

  for (const unit of units) {
    if (unit.goalChild.trim().length === 0 || unit.goalParent.trim().length === 0) {
      issues.push({
        level: 'error',
        rule: 'E9',
        taskId: unit.id,
        detail: '单元缺一句话目标（goalChild / goalParent）',
      });
    }

    if (unitOrders.has(unit.order)) {
      issues.push({
        level: 'error',
        rule: 'E10',
        taskId: unit.id,
        detail: `单元 order 重复（${unit.order}）`,
      });
    }
    unitOrders.add(unit.order);

    const taskOrders = new Set<number>();
    for (const task of unit.tasks) {
      if (taskOrders.has(task.order)) {
        issues.push({
          level: 'error',
          rule: 'E10',
          taskId: unit.id,
          detail: `任务 order 重复（${task.order}）`,
        });
      }
      taskOrders.add(task.order);
    }

    if (unit.tasks.length > 12) {
      issues.push({
        level: 'error',
        rule: 'E11',
        taskId: unit.id,
        detail: `单元任务过多（${unit.tasks.length}）`,
      });
    }

    if (unit.tasks.length === 0) {
      issues.push({
        level: 'warn',
        rule: 'W3',
        taskId: unit.id,
        detail: '单元为空，待填充',
      });
    } else if (!unit.debug && unit.tasks.length < 10) {
      issues.push({
        level: 'warn',
        rule: 'W2',
        taskId: unit.id,
        detail: `单元只有 ${unit.tasks.length} 件，待扩到 10`,
      });
    }
  }

  return issues;
}
