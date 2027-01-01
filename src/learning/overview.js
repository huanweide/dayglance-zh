import { dateToString } from '../utils/taskUtils.js'

export function bumpDate(date, days) {
  const local = new Date(date + 'T12:00:00')
  local.setDate(local.getDate() + days)
  return dateToString(local)
}

export function learningWeek(end, readDay) {
  return Array.from({length: 7}, (_, i) => {
    const date = bumpDate(end, i - 6)
    return {...readDay(date), date}
  })
}

function eligible(t) {
  return t?.id != null && !t.archived && !t.deleted && !t.skipped && !t.isExample &&
    !t._native && !t.read_only && !(t.imported && !t.isTaskCalendar)
}

export function planRows(tasks, date) {
  const seen = new Set()
  return tasks.filter(t => {
    if (!eligible(t) || t.date !== date || seen.has(t.id)) return false
    seen.add(t.id)
    return true
  }).sort((a,b) => (b.priority || 0) - (a.priority || 0) ||
    String(a.startTime || '24:00').localeCompare(b.startTime || '24:00'))
}

export function summarizeDay(rows) {
  const done = rows.filter(t => t.completed).length
  return {done, total: rows.length, left: rows.length - done}
}

// 专注完成、通知回调都只能对原任务执行一次“完成”，不能翻转已完成的任务。
export function resolveCompletion(tasks, snapshot) {
  if (!snapshot?.id || !snapshot.date) return null
  const same = tasks.filter(t => t.id === snapshot.id)
  const t = same[0]
  if (same.length !== 1 || !eligible(t) || t.completed || t.date !== snapshot.date || t.title !== snapshot.title) return null
  return t.id
}
