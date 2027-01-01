export const DEFAULT_GOAL = '专注学习'
export function goalName(text) {
  return (typeof text==='string' && Array.from(text.replace(/\s+/g,' ').trim()).slice(0,48).join('')) || DEFAULT_GOAL
}

// 旧日只知道任务用时。把剩余的自由时长保留为「专注学习」，不分配给任何课程。
export function dayActivities(day) {
  const total=day?.focusMs || 0
  const entries=new Map()
  let left=total
  for (const item of day?.activities ?? day?.tasks ?? []) {
    const n=item.ms ?? item.focusMs
    if (!Number.isSafeInteger(n) || n<=0 || n>left) continue
    const name=item.name || item.title || DEFAULT_GOAL
    entries.set(name,(entries.get(name) || 0)+n)
    left-=n
  }
  if (left) entries.set(DEFAULT_GOAL,(entries.get(DEFAULT_GOAL)||0)+left)
  return [...entries].map(([name,ms])=>({name,ms}))
}

export function recordActivity(day,state,elapsed) {
  const parts=dayActivities(day)
  const goal=goalName(state.goal)
  const name=goal===DEFAULT_GOAL && state.task?.title ? state.task.title : goal
  const entry=parts.find(x=>x.name===name)
  if(entry) entry.ms+=elapsed
  else parts.push({name,ms:elapsed})
  return parts
}
