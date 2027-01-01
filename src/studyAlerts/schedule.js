import { slotTime } from '../learning/nextStudy.mjs';
import { dateToString, stripWikilinksAndTags } from '../utils/taskUtils.js';
import { isValidDateStr } from '../utils/plannerCalendar.js';
import { dailyPriorityValue } from '../utils/dailyTaskPlan.js';

export const ALERT_KEY = 'day-planner-study-alerts-v1';
export const SEEN_KEY = 'day-planner-study-seen-v1';
const defaults = { enabled: true, morning: true, evening: true, urgent: true, private: false };
const minute = 60_000;

export function safeSettings(input) {
  return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [
    key, typeof input?.[key] === 'boolean' ? input[key] : value,
  ]));
}

export function localDay(now, delta = 0) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta, 12);
}

function deadline(task, day) {
  if (!task.isAllDay && typeof task.startTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(task.startTime)) {
    const duration = Number(task.duration);
    return new Date(day + 'T' + task.startTime).getTime() +
      (Number.isFinite(duration) && duration > 0 ? duration : 0) * minute;
  }
  // 没有时间的计划，直到次日零点才逾期；按当地日期进位，兼容夏令时。
  const end = new Date(day + 'T00:00');
  end.setDate(end.getDate() + 1);
  return end.getTime();
}

export function studyDay({ tasks = [], unscheduledTasks = [], getTasksForDate, isVisibleForUser, now = new Date() }) {
  const day = dateToString(now);
  const nativeIds = new Set(tasks.map(task => task?.id));
  const scheduled = getTasksForDate ? getTasksForDate(localDay(now)) : tasks;
  const rows = new Map();
  function put(task, inbox) {
    if (!task || task.id == null || task.archived || task.deleted || task.isExample || task.skipped ||
        (task.imported && !task.isTaskCalendar) || (isVisibleForUser && !isVisibleForUser(task))) return;
    if ((inbox ? task.deadline : task.date) !== day || !isValidDateStr(day)) return;
    const key = String(task.id);
    if (rows.has(key)) return;
    const due = deadline(inbox ? {} : task, day);
    const timed = !inbox && !task.isAllDay && Boolean(task.startTime);
    const title = stripWikilinksAndTags(String(task.title || '')) || '未命名计划';
    const level = dailyPriorityValue(task.priority, 2);
    const editable = !inbox && !task.imported && !task.isRecurringSeries && !key.startsWith('recurring-') && nativeIds.has(task.id);
    rows.set(key, { task, key, due, day, timed, title, level, inbox, editable });
  }
  scheduled.forEach(task => put(task, false));
  unscheduledTasks.forEach(task => put(task, true));
  const list = [...rows.values()].sort((a,b) => a.due - b.due || b.level - a.level);
  const pending = list.filter(r => !r.task.completed);
  return { day, list, pending, done: list.length - pending.length };
}

function titles(rows) {
  const names = rows.slice(0,3).map(row=>{
    const when=row.timed?slotTime(row.task)?.range:null;
    return [when,row.title.slice(0,28)].filter(Boolean).join(' ');
  }).join('、');
  return rows.length > 3 ? names + ' 等 ' + rows.length + ' 项' : names;
}

export function collectStudyAlerts(input) {
  const { now = new Date(), seen = new Set(), focusMs = 0, rounds = 0 } = input;
  const settings = safeSettings(input.settings);
  if (!settings.enabled) return [];
  const dateData = studyDay({ ...input, now });
  const { day, list, pending, done } = dateData;
  const hour = now.getHours();
  const alerts = [];
  const summary = (kind, title, fallback) => {
    const key = day + '/' + kind;
    if (!seen.has(key)) alerts.push({
      kind, keys: [key], title,
      body: (!settings.private && titles(pending)) || fallback,
    });
  };

  if (settings.morning && hour >= 8 && hour < 12) {
    summary('morning', '早安 · 今日待办 ' + pending.length + ' 项', pending.length ? '打开今日计划' : (done ? '今日计划已全部完成' : '今天还没有安排'));
  }
  if (settings.evening && hour >= 19) {
    const work = pending.length ? '待办 ' + pending.length + ' 项' : (done ? '今日已完成' : '今天还没有安排');
    const progress = (list.length ? '完成 ' + done + '/' + list.length + ' · ' : '') +
      Math.floor(focusMs / minute) + ' 分钟 · ' + rounds + ' 颗番茄';
    summary('evening', '晚间复盘 · ' + work, progress);
    if (alerts.length && pending.length && !settings.private) alerts[0].body = progress + '\n' + alerts[0].body;
  }
  if (!settings.urgent) return alerts;

  // 前夜跨天任务、次日凌晨任务也可能在当前时段临期。
  const nearby = [-1, 1].flatMap(offset => studyDay({ ...input, now: localDay(now, offset) }).pending);
  const buckets = { soon: [], overdue: [] };
  for (const row of [...pending, ...nearby]) {
    const left = row.due - now.getTime();
    const lead = row.timed ? 15 : 120;
    if (left > lead * minute || left < -24 * 60 * minute) continue;
    // 全天计划的逾期提示留到早晨，避免午夜弹窗。
    if (!row.timed && left <= 0 && hour < 8) continue;
    const kind = left <= 0 ? 'overdue' : 'soon';
    const key = JSON.stringify([kind, row.key, row.due]);
    if (!seen.has(key)) buckets[kind].push({ ...row, alertKey: key });
  }
  for (const [kind, rows] of Object.entries(buckets)) {
    if (!rows.length) continue;
    rows.sort((a,b) => a.due - b.due);
    const label = kind === 'overdue' ? '已过期' : '快到期';
    alerts.push({ kind, keys: rows.map(row => row.alertKey),
      title: label + ' · ' + rows.length + ' 项待办',
      body: settings.private ? '打开日历查看' : titles(rows) });
  }
  return alerts;
}
