// 日历、复盘和本机 MCP 共用此规则。时间均取设备本地日历，缺少归属的时间不按标题和时段猜测。
const natural = n => Number.isSafeInteger(n) && n >= 0
const key = t => String(t.id)
function uniqueRows(rows,date) {
  const all = rows.filter(t=>t?.date===date && t.id!=null && typeof t.title==='string')
  const counts=new Map()
  for(const t of all) counts.set(key(t),(counts.get(key(t))||0)+1)
  return all.filter(t=>counts.get(key(t))===1)
}
export function studyFacts(rows,study,date) {
  const index=new Map(uniqueRows(rows,date).map(t=>[key(t),t]))
  const match=t=>{
    if(!t || t.date!==date)return null
    const row=index.get(key(t))
    return row && row.title.slice(0,160)===t.title ? row : null
  }
  const facts={tasks:[]}
  const total=natural(study?.focusMs)?study.focusMs:0
  const seen=new Set()
  let sum=0
  for(const t of study?.tasks??[]){
    const row=match(t)
    if(!row || !natural(t.focusMs) || !t.focusMs)continue
    if(seen.has(key(t)) || sum+t.focusMs>total){
      facts.tasks=[]; sum=0; break
    }
    seen.add(key(t))
    sum+=t.focusMs
    facts.tasks.push({id:row.id,focusMs:t.focusMs,rounds:natural(t.rounds)?t.rounds:0})
  }
  facts.unlinkedMs=total-sum
  const session=study?.session
  if(session && ['focus','break','choice','ready'].includes(session.phase) && typeof session.running==='boolean'){
    const task=match(session.task)
    facts.session={phase:session.phase,running:session.running,...(task?{taskId:task.id}:{})}
  }
  return facts
}

const hhmm=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
export function slotTime(row) {
  const start=row.startTime??row.start_time
  if(row.isAllDay || row.all_day || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start))return null
  const minute=Number(start.slice(0,2))*60+Number(start.slice(-2))
  const n=Number(row.duration??row.duration_minutes)
  const minutes=Number.isInteger(n)&&n>0?n:0
  const end=minute+minutes
  const range=minutes?start+'–'+(end>=1440?'次日 ':'')+hhmm(end):start
  return {minute,minutes,range}
}

// 只展示本日日历当前或下一时段，标题与学习时长都不参与推断。
export function nextStudy(rows,study,date,now=new Date()){
  const local=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
  if(local!==date)return null
  const minute=now.getHours()*60+now.getMinutes()
  const slots=[]
  for(const row of uniqueRows(rows,date)){
    if(row.completed || row.archived || row.deleted || row.skipped || row.read_only)continue
    const slot=slotTime(row)
    if(!slot || slot.minute+Math.max(1,slot.minutes)<=minute)continue
    slots.push({id:row.id,date,title:row.title,...slot,reason:slot.minute<=minute?'current':'upcoming'})
  }
  return slots.sort((a,b)=>a.minute-b.minute)[0]??null
}
