import type { MicroTask, TaskStep } from '@/types';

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

/** 只看最后一个句子——指令部分允许出现答案，问句部分不允许 */
function trailingQuestion(prompt: string): string {
  const parts = prompt.split(/[。！？]/).filter((part) => part.trim().length > 0);
  return parts[parts.length - 1] ?? prompt;
}

function checkStep(
  task: MicroTask,
  step: TaskStep,
  level: number,
  where: string
): Issue[] {
  const issues: Issue[] = [];
  const literacy = task.kind === 'literacy';
  const correct = step.options.find((option) => option.id === step.correctOptionId);

  if (!literacy) {
    const bad = step.options.filter(
      (option) => !option.icon && !isNumeric(option.label)
    );
    if (bad.length > 0) {
      issues.push({
        level: 'error',
        rule: 'E3',
        taskId: task.id,
        detail: `${where}：选项缺图标且非数字（${bad.map((o) => o.label).join('、')}）`,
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

  if (!literacy && level >= 2 && correct) {
    const tail = trailingQuestion(step.prompt);
    if (tail.includes(correct.label)) {
      issues.push({
        level: 'error',
        rule: 'E5',
        taskId: task.id,
        detail: `${where}：题干问句里出现了答案「${correct.label}」`,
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
