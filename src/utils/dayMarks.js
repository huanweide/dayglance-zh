// 每日「计划 / 复盘」标记：独立本机存储，不动每日笔记的 IndexedDB 与同步链路。
// 值结构：{ "YYYY-MM-DD": { text: string, updatedAt: string } }

export const DAY_MARK_KINDS = Object.freeze(['plan', 'review']);

export const DAY_MARK_KEYS = Object.freeze({
  plan: 'day-planner-daily-plan',
  review: 'day-planner-daily-review',
});

/** 写入一条标记；文本为空（或全空白）等于删除这一天。返回新对象，不修改入参。 */
export function setDayMark(store, dateStr, text) {
  if (!dateStr) return store || {};
  const next = { ...(store || {}) };
  const value = typeof text === 'string' ? text.trim() : '';
  const outcome=next[dateStr]?.outcome;
  const rated=outcome==='win'||outcome==='loss';
  if (!value && !rated) {
    delete next[dateStr];
    return next;
  }
  next[dateStr] = { text: value, updatedAt: new Date().toISOString(), ...(rated?{outcome}:{}) };
  return next;
}

/** 这一天有没有写计划/复盘（只认非空文本）。 */
export function hasDayMark(store, dateStr) {
  const entry = store?.[dateStr];
  return !!(entry && (entry.outcome==='win'||entry.outcome==='loss'||(typeof entry.text === 'string' && entry.text.trim())));
}

/** 读取这一天的文本，没有就是空字符串。 */
export function getDayMarkText(store, dateStr) {
  const entry = store?.[dateStr];
  return entry && typeof entry.text === 'string' ? entry.text : '';
}

/** 从 localStorage 读一个类型；坏数据按空处理。 */
export function readDayMarks(kind) {
  const key = DAY_MARK_KEYS[kind];
  if (!key || typeof localStorage === 'undefined') return {};
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

/** 写回 localStorage；隐私模式等失败时静默，内存状态仍可用。 */
export function writeDayMarks(kind, store) {
  const key = DAY_MARK_KEYS[kind];
  if (!key || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(store || {}));
    globalThis.window?.dispatchEvent?.(new CustomEvent('daymarks:change',{detail:kind}));
  } catch { /* 仅本次会话有效 */ }
}

/** 一次读出两种标记，给月历同时渲染红黄点。 */
export function readAllDayMarks() {
  return { plan: readDayMarks('plan'), review: readDayMarks('review') };
}

/** 只有「从没写 → 第一次写出内容」才算点亮，修改已有点亮的内容不重复庆祝。 */
export function shouldCelebrate(prevText, nextText) {
  const before = typeof prevText === 'string' ? prevText.trim() : '';
  const after = typeof nextText === 'string' ? nextText.trim() : '';
  return !before && !!after;
}
