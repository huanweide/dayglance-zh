/**
 * 长期完成记录：只追加，不改历史。
 * 一条完成事件只记“哪个任务、什么时候完成”。取消勾选追加一条 revert，
 * 汇总时把最近一条同 taskId 的完成抵消掉，历史仍然可回放。
 */

export const COMPLETION_LOG_KEY = 'day-planner-completion-log-v1';
export const COMPLETION_LOG_LIMIT = 5000;

function readRaw() {
  try {
    const raw = localStorage.getItem(COMPLETION_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRaw(events) {
  try {
    localStorage.setItem(COMPLETION_LOG_KEY, JSON.stringify(events.slice(-COMPLETION_LOG_LIMIT)));
  } catch {
    // 存储满了就当这条没记上；不能让记日志影响勾选本身。
  }
}

function emitChange() {
  try {
    window.dispatchEvent(new CustomEvent('day-planner-completion-log'));
  } catch {
    // 非浏览器环境（测试）没有 window。
  }
}

export function readCompletionEvents() {
  return readRaw();
}

export function logCompletion(task, now = new Date()) {
  if (!task || task.id === undefined || task.id === null) return;
  const at = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const date = task.date || at.slice(0, 10);
  const events = readRaw();
  events.push({
    id: at + ':' + String(task.id),
    taskId: String(task.id),
    title: task.title || '',
    projectId: task.projectId || null,
    date,
    at,
  });
  writeRaw(events);
  emitChange();
}

export function revertCompletion(taskId, now = new Date()) {
  const at = now instanceof Date ? now.toISOString() : new Date(now).toISOString();
  const events = readRaw();
  events.push({ id: at + ':revert:' + String(taskId), taskId: String(taskId), revert: true, at });
  writeRaw(events);
  emitChange();
}

/**
 * 汇总：按时间顺序回放，完成 +1，revert 抵消最近一条同 taskId 的完成。
 */
export function summarizeCompletions(events) {
  const open = new Map();
  let all = 0;
  const byMonth = {};
  const byYear = {};
  for (const e of events) {
    if (!e || !e.at) continue;
    const key = String(e.taskId);
    if (e.revert) {
      const idx = open.get(key);
      if (idx === undefined) continue;
      const removed = idx;
      open.delete(key);
      all -= 1;
      const month = removed.at.slice(0, 7);
      const year = month.slice(0, 4);
      byMonth[month] = (byMonth[month] || 0) - 1;
      byYear[year] = (byYear[year] || 0) - 1;
      continue;
    }
    open.set(key, e);
    all += 1;
    const month = e.at.slice(0, 7);
    const year = month.slice(0, 4);
    byMonth[month] = (byMonth[month] || 0) + 1;
    byYear[year] = (byYear[year] || 0) + 1;
  }
  return { all, byMonth, byYear };
}

export function completionTotals(now = new Date()) {
  const at = now instanceof Date ? now : new Date(now);
  const month = at.toISOString().slice(0, 7);
  const year = month.slice(0, 4);
  const { all, byMonth, byYear } = summarizeCompletions(readRaw());
  return {
    all,
    thisMonth: Math.max(0, byMonth[month] || 0),
    thisYear: Math.max(0, byYear[year] || 0),
  };
}
