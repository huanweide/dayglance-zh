/**
 * 每日任务与计划共用同一份任务模型：优先级 3=高 / 2=中 / 1=低。
 * 计划只是带日期、优先级且不占用时间段的普通任务，不另存一份清单。
 * 纯函数，不读写存储；写入由 useTaskActions 完成，这样勾选、撤销、同步走同一套路径。
 */
import { createdTimestamp } from './createdAt.js';
import { isValidDateStr } from './plannerCalendar.js';

export const DAILY_PRIORITIES = Object.freeze([
  Object.freeze({ value: 3, key: 'high', label: '高', fullName: '高优先级', dotClass: 'bg-red-500', taskColor: 'bg-rose-500', badgeClass: 'border-red-200 bg-red-50 text-red-700 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200', accentTextClass: 'text-stone-600 dark:text-gray-300', ringClass: 'border-rose-400 text-rose-500 dark:border-rose-400 dark:text-rose-300', softRowClass: 'hover:bg-stone-100/70 dark:hover:bg-gray-700/25' }),
  Object.freeze({ value: 2, key: 'medium', label: '中', fullName: '中优先级', dotClass: 'bg-yellow-400', taskColor: 'bg-amber-500', badgeClass: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-yellow-400/30 dark:bg-yellow-400/10 dark:text-yellow-200', accentTextClass: 'text-stone-600 dark:text-gray-300', ringClass: 'border-amber-500 text-amber-700 dark:border-amber-400 dark:text-amber-300', softRowClass: 'hover:bg-stone-100/70 dark:hover:bg-gray-700/25' }),
  Object.freeze({ value: 1, key: 'low', label: '低', fullName: '低优先级', dotClass: 'bg-emerald-500', taskColor: 'bg-emerald-500', badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200', accentTextClass: 'text-stone-600 dark:text-gray-300', ringClass: 'border-emerald-500 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300', softRowClass: 'hover:bg-stone-100/70 dark:hover:bg-gray-700/25' }),
]);

export const DEFAULT_DAILY_PRIORITY = 2;

const BY_VALUE = new Map(DAILY_PRIORITIES.map((entry) => [entry.value, entry]));
const BY_KEY = new Map(DAILY_PRIORITIES.map((entry) => [entry.key, entry]));

/** 可接受数值或枚举名；不认识的值返回 fallback（默认不猜测，返回 null）。 */
export function dailyPriorityValue(value, fallback = null) {
  if (typeof value === 'number' && BY_VALUE.has(value)) return value;
  if (typeof value === 'string') {
    if (BY_VALUE.has(Number(value))) return Number(value);
    if (BY_KEY.has(value)) return BY_KEY.get(value).value;
  }
  return fallback;
}

export function dailyPriorityMeta(value) {
  return BY_VALUE.get(dailyPriorityValue(value)) || null;
}

/** 高 → 中 → 低 → 高，供标签就地切换分类。 */
export function nextDailyPriority(value) {
  const current = dailyPriorityValue(value, DEFAULT_DAILY_PRIORITY);
  return current === 3 ? 2 : current === 2 ? 1 : 3;
}

/** 是否是由每日计划入口创建的全天任务（旧任务即使有 priority 也不强行归入）。 */
export function isDailyPlanTask(task) {
  return Boolean(task)
    && task.isAllDay === true
    && isValidDateStr(task.date)
    && dailyPriorityValue(task.priority) !== null;
}

/** 统一创建函数：日期绑定、三档优先级、不填开始/结束时间。输入不合法时不创建。 */
export function createDailyPlanTask({ title, date, priority = DEFAULT_DAILY_PRIORITY, id, now = new Date() } = {}) {
  if (!isValidDateStr(date)) return null;
  const cleanTitle = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : '';
  if (!cleanTitle) return null;
  const level = dailyPriorityValue(priority);
  if (level === null) return null;
  const meta = BY_VALUE.get(level);
  const taskId = typeof id === 'string' && id.trim() ? id.trim() : globalThis.crypto.randomUUID();
  return {
    id: taskId,
    title: cleanTitle,
    date,
    priority: level,
    completed: false,
    isAllDay: true,
    startTime: null,
    duration: 0,
    color: meta.taskColor,
    notes: '',
    subtasks: [],
    createdAt: createdAtStamp(now),
  };
}

// 给快速连续录入保留毫秒级先后顺序；整秒时仍沿用通用时间戳格式，旧数据无需迁移。
function createdAtStamp(now) {
  const base = createdTimestamp(now);
  const ms = now?.getMilliseconds?.();
  if (!Number.isFinite(ms) || ms === 0) return base;
  return base.replace(/([+-]\d{2}:\d{2})$/, '.' + String(ms).padStart(3, '0') + '$1');
}

function createdOrder(task) {
  const parsed = typeof task.createdAt === 'string' ? Date.parse(task.createdAt) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
}

function compareCreation(a, b) {
  const ta = createdOrder(a);
  const tb = createdOrder(b);
  if (ta !== tb) {
    if (ta === null) return 1; // 没有可解析时间戳的旧记录排在已知时间之后，绝不丢行。
    if (tb === null) return -1;
    return ta - tb;
  }
  return String(a.id).localeCompare(String(b.id));
}

/** 按高 → 中 → 低分组；组内按创建时间稳定排序，勾选后不跳位。 */
export function groupDailyTasks(tasks, { includeEmpty = false } = {}) {
  const groups = DAILY_PRIORITIES.map((meta) => ({ ...meta, tasks: [] }));
  const byValue = new Map(groups.map((group) => [group.value, group]));
  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (!isDailyPlanTask(task)) continue;
    // Stored/imported priorities may arrive as numeric strings (for example "3" or "high").
    // Group by the normalized numeric level, never by the raw value, so aliases cannot crash rendering.
    const level = dailyPriorityValue(task.priority);
    const group = level === null ? null : byValue.get(level);
    if (group) group.tasks.push(task);
  }
  for (const group of groups) {
    group.tasks.sort(compareCreation);
  }
  return includeEmpty ? groups : groups.filter((group) => group.tasks.length > 0);
}

export function dailyPlanProgress(tasks) {
  const list = (Array.isArray(tasks) ? tasks : []).filter(isDailyPlanTask);
  const completed = list.filter((task) => task.completed).length;
  return { total: list.length, completed, allDone: list.length > 0 && completed === list.length };
}

export function tasksForDailyPlanDate(tasks, dateStr) {
  if (!isValidDateStr(dateStr)) return [];
  return (Array.isArray(tasks) ? tasks : []).filter((task) => isDailyPlanTask(task) && task.date === dateStr);
}
