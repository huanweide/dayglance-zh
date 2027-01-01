// 同一时刻只有主窗口计时。悬浮窗只能显示快照、请求一个明确动作。
export const STUDY_KEY = 'day-planner-study-v1';
export const MINUTE = 60_000;
export const FOCUS_MS = 25 * MINUTE;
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
    v: 1, phase: 'idle', running: false, last: 0, task: null,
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
    Array.isArray(d.tasks) && d.tasks.every(t => taskRef(t) && natural(t.focusMs) && natural(t.rounds));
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
  return { ...freshStudy(), ...saved, days, running: false, last: 0, notice: '', pinned: saved.pinned === true, task: taskRef(saved.task) };
}

export function readStudyDay(date = studyDate(), storage) {
  const raw = loadRaw(storage);
  const d = raw?.days?.[date];
  if (raw?.readError || (d != null && !validDay(d, date))) return { ...emptyDay(date), unavailable:true };
  return validDay(d, date) ? d : emptyDay(date);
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

export function stepStudy(previous, { type, task }, now = Date.now()) {
  if (previous.readError) return previous;
  if (!previous.running && type === 'tick') return previous;
  const s = { ...previous, days: { ...previous.days } };
  if (s.running) advance(s, now);
  const timed = s.phase === 'focus' || s.phase === 'break';
  if (type === 'pin' || type === 'unpin') s.pinned = type === 'pin';
  if (type === 'pause') s.running = false;
  if (type === 'resume' && timed && !s.running) {
    s.running = true; s.last = now;
  }
  if (type === 'stop') {
    Object.assign(s, { phase: 'idle', running: false, leftMs: FOCUS_MS, totalMs: FOCUS_MS, task: null, pinned: false, notice: '' });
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
      running: true, last: now, leftMs: FOCUS_MS, totalMs: FOCUS_MS, earnedMs: 0, notice: '',
    });
  }
  return s;
}

export function describeClock(s) {
  return {
    phase: s.phase, time: clockText(s.leftMs), title: s.task?.title || '自由专注',
    running: s.running, pinned: s.pinned, bank: clockText(s.bankMs),
    progress: 1 - s.leftMs / s.totalMs, notice: s.notice,
  };
}
