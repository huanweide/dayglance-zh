// 同一时刻只有主窗口计时。悬浮窗只能显示快照、请求一个明确动作。
import {DEFAULT_GOAL,goalName,recordActivity} from './activities.js';

export const STUDY_KEY = 'day-planner-study-v1';
export const MINUTE = 60_000;
export const FOCUS_MS = 25 * MINUTE;
const validMinutes = n => Number.isInteger(n) && n >= 1 && n <= 180;
const modes = ['classic','flow','block'];
const duration = state => (state.mode === 'block' ? state.blockMinutes : state.minutes) * MINUTE;
export const countingUp = s => s.mode === 'flow' && !['break','ready'].includes(s.phase);
const pad = (n) => String(n).padStart(2, '0');

export function studyDate(value = Date.now()) {
  const d = new Date(value);
  return [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-');
}

export function clockText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
}

export function minutesText(ms) {
  if (ms < MINUTE) return ms ? Math.floor(ms / 1000) + ' 秒' : '0 分钟';
  const m = Math.floor(ms / MINUTE);
  return m >= 60 ? Math.floor(m / 60) + ' 小时' + (m % 60 ? ' ' + m % 60 + ' 分' : '') : m + ' 分钟';
}

export function freshStudy() {
  return {
    v: 1, phase: 'idle', running: false, last: 0, task: null, minutes: 25, goal:DEFAULT_GOAL,
    mode:'classic', blockMinutes:90, elapsedMs:0, sound:true,
    leftMs: FOCUS_MS, totalMs: FOCUS_MS, bankMs: 0, earnedMs: 0,
    pinned: false, days: {}, notice: '',
  };
}

function emptyDay(date) {
  return { date, focusMs: 0, restMs: 0, rounds: 0, deferredMs: 0, tasks: [] };
}

function taskRef(task) {
  if (typeof task?.title !== 'string' || task.id == null || !['number','string'].includes(typeof task.id)) return null;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(task.date ?? '') ? { date: task.date } : {};
  return { id: task.id, title: task.title.slice(0, 160) || '未命名', ...date };
}

const natural = (n) => Number.isSafeInteger(n) && n >= 0;

function validDay(d, date) {
  return d?.date === date && [d.focusMs,d.restMs,d.rounds,d.deferredMs].every(natural) &&
    Array.isArray(d.tasks) && d.tasks.every(t => taskRef(t) && natural(t.focusMs) && natural(t.rounds)) &&
    (d.activities===undefined || (Array.isArray(d.activities) && d.activities.every(a=>typeof a?.name==='string' && natural(a.ms)) &&
      d.activities.reduce((sum,a)=>sum+a.ms,0)===d.focusMs));
}

function loadRaw(storage) {
  try {
    const raw = (storage ?? globalThis.localStorage)?.getItem(STUDY_KEY);
    if (raw == null) return null;
    const state = JSON.parse(raw);
    return state?.v === 1 && state.days && typeof state.days === 'object' && !Array.isArray(state.days) ? state : { readError: true };
  } catch { return { readError: true }; }
}

export function loadStudy(storage) {
  const saved = loadRaw(storage);
  if (!saved) return freshStudy();
  if (saved.readError) return { ...freshStudy(), readError: true };
  const valid = ['idle','focus','choice','break','ready'].includes(saved.phase) &&
    [saved.leftMs, saved.totalMs, saved.bankMs, saved.earnedMs].every(natural) &&
    saved.totalMs > 0 && saved.leftMs <= saved.totalMs && saved.earnedMs <= saved.bankMs &&
    (saved.phase !== 'break' || saved.leftMs === saved.bankMs) &&
    (!['break','focus'].includes(saved.phase) || saved.leftMs > 0);
  const days = Object.fromEntries(Object.entries(saved.days).filter(([date,d]) => validDay(d,date)));
  if (Object.keys(days).length !== Object.keys(saved.days).length) return { ...freshStudy(), days, readError:true };
  if (!valid) return { ...freshStudy(), days };
  // 开机、刷新和崩溃恢复都只取最后一个检查点，不追补离线时长。
  return { ...freshStudy(), ...saved, days, running: false, last: 0, notice: '', pinned: saved.pinned === true,
    minutes: validMinutes(saved.minutes) ? saved.minutes : 25, task: taskRef(saved.task), goal:goalName(saved.goal),
    mode:modes.includes(saved.mode) ? saved.mode : 'classic', sound:saved.sound !== false,
    blockMinutes:validMinutes(saved.blockMinutes) ? saved.blockMinutes : 90,
    elapsedMs:natural(saved.elapsedMs) ? saved.elapsedMs : 0 };
}

export function readStudyDay(date = studyDate(), storage) {
  const raw = loadRaw(storage);
  const d = raw?.days?.[date];
  if (raw?.readError || (d != null && !validDay(d, date))) return { ...emptyDay(date), unavailable:true };
  // 活动名留在本机成就页。原 MCP 和私库只收到原有的日历与用时字段。
  const day = validDay(d,date) ? {...d} : emptyDay(date);
  delete day.activities;
  if (date !== studyDate() || !['focus','break','ready','choice'].includes(raw?.phase)) return day;
  const age = Date.now() - raw.last;
  const running = raw.running === true && age >= 0 && age <= 90000;
  return {...day, session:{phase:raw.phase,running,task:taskRef(raw.task)}};
}

// 日期边界取下一个本地午夜，不按固定的 24 小时推算。
function book(state, start, end, finished) {
  for (let cursor = start; cursor < end;) {
    const date = studyDate(cursor);
    const midnight = new Date(cursor);
    midnight.setHours(24,0,0,0);
    const next = Math.min(midnight.getTime(), end);
    const elapsed = next - cursor;
    const day = { ...(state.days[date] ?? emptyDay(date)) };
    if (state.phase === 'break') {
      day.restMs += elapsed;
    } else {
      const credit = Number(finished && next === end);
      day.activities = recordActivity(day,state,elapsed);
      day.focusMs += elapsed;
      day.rounds += credit;
      if (state.task) {
        const index = day.tasks.findIndex(t => t.id === state.task.id);
        const row = day.tasks[index];
        day.tasks = day.tasks.slice();
        day.tasks[index < 0 ? day.tasks.length : index] = {
          ...state.task, focusMs: (row?.focusMs ?? 0) + elapsed, rounds: (row?.rounds ?? 0) + credit,
        };
      }
      if (credit) {
        state.earnedMs = (day.rounds % 4 ? 5 : 15) * MINUTE;
        state.bankMs += state.earnedMs;
      }
    }
    state.days[date] = day;
    cursor = next;
  }
}

function advance(s, now) {
  const elapsed = now - s.last;
  // 休眠或系统时间跳变，宁可退回最近心跳，也不虚记一轮。
  if (elapsed < 0 || elapsed > 90_000) { s.running = false; return; }
  if (s.phase === 'focus' && s.mode === 'flow') {
    book(s,s.last,now,false);
    s.last = now;
    s.elapsedMs += elapsed;
    return;
  }
  const delta = Math.min(elapsed, s.leftMs);
  book(s, s.last, s.last + delta, delta === s.leftMs);
  s.last = now;
  s.leftMs -= delta;
  if (s.phase === 'break') s.bankMs = s.leftMs;
  if (s.leftMs === 0) {
    s.running = false;
    s.phase = s.phase === 'focus' ? 'choice' : 'ready';
    s.notice = s.phase + '-' + now;
  }
}

export function stepStudy(previous, { type, task, goal }, now = Date.now()) {
  if (previous.readError) return previous;
  if (type === 'sound') return { ...previous, sound:!previous.sound };
  if (type === 'configure') {
    if (previous.phase !== 'idle' || !task || typeof task !== 'object') return previous;
    const mode = task.mode ?? previous.mode;
    if (!modes.includes(mode)) return previous;
    const next = { ...previous, mode, elapsedMs:0 };
    if ('minutes' in task) {
      if (!validMinutes(task.minutes) || mode === 'flow') return previous;
      next[mode === 'block' ? 'blockMinutes' : 'minutes'] = task.minutes;
    }
    return { ...next, leftMs:duration(next), totalMs:duration(next) };
  }
  if (!previous.running && type === 'tick') return previous;
  const s = { ...previous, days: { ...previous.days } };
  if (s.running) advance(s, now);
  // 点击与截止时间重合，先交付刚结束的一轮，不能吞掉提示或自动开始下一轮。
  if (previous.running && s.phase !== previous.phase) return s;
  const timed = s.phase === 'focus' || s.phase === 'break';
  if (type === 'pin' || type === 'unpin') s.pinned = type === 'pin';
  if (type === 'pause') s.running = false;
  if (type === 'attach' && previous.phase === 'focus' && !previous.running && !previous.task &&
      task?.date === studyDate(now) && !task.completed && !task.archived && !task.deleted) {
    // 只改变下一次恢复后的归属。已经结算的自由时长不改写。
    s.task = taskRef(task);
  }
  if (type === 'finish' && s.phase === 'focus' && s.mode === 'flow') {
    // 心流不计番茄。按实际用时的五分之一、精确到秒攒休息，短于一分钟只记时。
    s.earnedMs = s.elapsedMs < MINUTE ? 0 : Math.floor(s.elapsedMs / 5000) * 1000;
    s.bankMs += s.earnedMs;
    s.phase='choice';
    s.running=false;
    s.notice='';
    return s;
  }
  if (type === 'resume' && timed && !s.running) {
    s.running = true; s.last = now;
  }
  if (type === 'stop') {
    s.goal=DEFAULT_GOAL;
    Object.assign(s, { phase: 'idle', running: false, leftMs: duration(s), totalMs: duration(s), elapsedMs:0, task: null, pinned: false, notice: '' });
  }
  if (type === 'rest' && !timed && s.bankMs > 0) {
    Object.assign(s, { phase: 'break', running: true, leftMs: s.bankMs, totalMs: s.bankMs, last: now, earnedMs: 0, notice: '' });
  }
  if (!timed && (type === 'start' || (type === 'continue' && s.phase !== 'idle'))) {
    // 只记录这次新赚且首次推迟的休息，旧余额不再重复计入。
    if (s.earnedMs > 0) {
      const date = studyDate(now);
      const day = s.days[date] ?? emptyDay(date);
      s.days[date] = { ...day, deferredMs: day.deferredMs + s.earnedMs };
    }
    Object.assign(s, {
      phase: 'focus', task: type === 'start' ? taskRef(task) : s.task,
      goal: type === 'start' ? goalName(goal) : goalName(s.goal),
      running: true, last: now, elapsedMs:0, leftMs: duration(s), totalMs: duration(s), earnedMs: 0, notice: '',
    });
  }
  return s;
}

export function describeClock(s) {
  return {
    phase: s.phase, mode:s.mode, time: clockText(countingUp(s) ? Math.floor(s.elapsedMs/1000)*1000 : s.leftMs),
    title: goalName(s.goal),
    running: s.running, pinned: s.pinned, bank: clockText(s.bankMs),
    progress: countingUp(s) ? 0 : 1 - s.leftMs / s.totalMs, notice: s.notice,
  };
}
