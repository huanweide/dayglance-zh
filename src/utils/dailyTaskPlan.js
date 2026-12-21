/**
 * 每日任务与计划共用同一份任务模型：优先级 3=高 / 2=中 / 1=低。
 * 计划只是带日期、优先级且不占用时间段的普通任务，不另存一份清单。
 * 纯函数，不读写存储；写入由 useTaskActions 完成，这样勾选、撤销、同步走同一套路径。
 */
import { createdTimestamp } from './createdAt.js';
import { isValidDateStr } from './plannerCalendar.js';

export const DAILY_PRIORITIES = Object.freeze([
  Object.freeze({ value: 3, key: 'high', label: '高', fullName: '高优先级', dotClass: 'bg-rose-500', taskColor: 'bg-rose-500', badgeClass: 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200', accentTextClass: 'text-rose-600 dark:text-rose-300', ringClass: 'border-rose-400 text-rose-500 dark:border-rose-400 dark:text-rose-300', softRowClass: 'hover:bg-rose-50/70 dark:hover:bg-rose-500/10' }),
  Object.freeze({ value: 2, key: 'medium', label: '中', fullName: '中优先级', dotClass: 'bg-amber-500', taskColor: 'bg-amber-500', badgeClass: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200', accentTextClass: 'text-amber-700 dark:text-amber-300', ringClass: 'border-amber-500 text-amber-700 dark:border-amber-400 dark:text-amber-300', softRowClass: 'hover:bg-amber-50/70 dark:hover:bg-amber-500/10' }),
  Object.freeze({ value: 1, key: 'low', label: '低', fullName: '低优先级', dotClass: 'bg-emerald-500', taskColor: 'bg-emerald-500', badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200', accentTextClass: 'text-emerald-700 dark:text-emerald-300', ringClass: 'border-emerald-500 text-emerald-700 dark:border-emerald-400 dark:text-emerald-300', softRowClass: 'hover:bg-emerald-50/70 dark:hover:bg-emerald-500/10' }),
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
    createdAt: createdTimestamp(now),
  };
}

function createdOrder(task) {
  return typeof task.createdAt === 'string' ? task.createdAt : '';
}

/** 按高 → 中 → 低分组；组内按创建时间稳定排序，勾选后不跳位。 */
export function groupDailyTasks(tasks, { includeEmpty = false } = {}) {
  const groups = DAILY_PRIORITIES.map((meta) => ({ ...meta, tasks: [] }));
  const byValue = new Map(groups.map((group) => [group.value, group]));
  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (!isDailyPlanTask(task)) continue;
    byValue.get(task.priority).tasks.push(task);
  }
  for (const group of groups) {
    group.tasks.sort((a, b) => createdOrder(a).localeCompare(createdOrder(b)) || String(a.id).localeCompare(String(b.id)));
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
