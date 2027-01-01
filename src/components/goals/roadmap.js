import {slotTime} from '../../learning/nextStudy.mjs'

export function datedGroups(tasks,left,right,pending=false){
  const days=new Map()
  for(const task of tasks){
    if(!task?.date || task.id==null || task.deleted || task.archived || task.skipped || task.isExample || (pending&&task.completed))continue
    const ms=Date.parse(task.date+'T00:00:00')
    if(!(ms>=left && ms<right))continue
    if(!days.has(task.date))days.set(task.date,new Map())
    const group=days.get(task.date)
    if(!group.has(task.id))group.set(task.id,{task,slot:slotTime(task)})
  }
  return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,group])=>({
    date,items:[...group.values()].sort((a,b)=>(a.slot?.minute??-1)-(b.slot?.minute??-1))
  }))
}

export function barRange(item,left,right) {
  const date=item.startDate?Date.parse(item.startDate+'T00:00:00'):Date.parse(item.createdAt)
  const start=Number.isFinite(date)?date:left
  const end=item.targetDate?new Date(item.targetDate+'T00:00:00'):null
  if(end)end.setDate(end.getDate()+1)
  if(start>=right || (end && +end<=left))return null
  const length=right-left
  const l=Math.max(0,(start-left)/length*100)
  const r=Math.min(100,((end && Number.isFinite(+end)?+end:right)-left)/length*100)
  return {left:l,width:Math.max(0,r-l),start,open:!end}
}
