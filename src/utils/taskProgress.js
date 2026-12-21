/**
 * 任务卡上的两个进度：
 * - 完成比：子任务里勾了几个；没有子任务就看整体是否完成。
 * - 时间比：从开始时间到截止（开始 + 时长）已经过去多少，剩余百分比。
 * 纯函数，不读时钟以外的外部状态。
 */

export function taskProgress(task, now = new Date()) {
  const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
  const done = subtasks.filter((s) => s?.completed).length;
  const total = subtasks.length;
  const completionRatio = total > 0 ? done / total : (task?.completed ? 1 : 0);

  let timeRatio = null;
  let remainingPct = null;
  const duration = Number(task?.duration);
  if (!task?.isAllDay && task?.date && task?.startTime && Number.isFinite(duration) && duration > 0) {
    const start = new Date(task.date + 'T' + task.startTime + ':00');
    if (!Number.isNaN(start.getTime())) {
      const end = new Date(start.getTime() + duration * 60000);
      const at = now instanceof Date ? now : new Date(now);
      if (at < start) {
        timeRatio = 0;
        remainingPct = 100;
      } else {
        const ratio = (at.getTime() - start.getTime()) / (end.getTime() - start.getTime());
        timeRatio = Math.min(1, Math.max(0, ratio));
        remainingPct = Math.round((1 - timeRatio) * 100);
      }
    }
  }

  return {
    done,
    total,
    completionPct: Math.round(completionRatio * 100),
    timeRatio,
    remainingPct,
  };
}
