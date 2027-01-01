export function recordKey(task) {
  // 原始记录仅保存在本机，沿用旧版按日期和计划 ID 分开的键。
  return 'day-planner-study-notes-v1:'+(task ? JSON.stringify([task.date,task.id]) : 'free')
}

export function readNote(key){
  try{
    const text = globalThis.localStorage?.getItem(key)
    if (!text) return {}
    const parsed = JSON.parse(text)
    if (parsed && typeof parsed==='object' && !Array.isArray(parsed)
       && Object.values(parsed).every(v=>typeof v==='string'))return parsed
  }catch{ /* 读取失败时保留原始值。 */ }
  return null
}
