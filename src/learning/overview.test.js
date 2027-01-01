import { describe,it,expect } from 'vitest'
import { bumpDate, learningWeek, summarizeDay, resolveCompletion, planRows } from './overview.js'
const tasks = [
  {id:'1',title:'物理',date:'2027-01-01',completed:false,isAllDay:true,priority:2},
  {id:'2',title:'物理',date:'2027-01-01',completed:true,priority:3},
  {id:'3',title:'物理',date:'2026-12-31',completed:false},
  {id:'4',title:'物理',date:'2027-01-01',archived:true},
  {id:'5',title:'复习',date:'2027-01-01',startTime:'13:30',duration:35}
]
describe('学习页按本地日期与唯一任务计数',()=>{
  it('跨年、闰日与上周同期',()=>{
    expect(bumpDate('2027-01-01',-1)).toBe('2026-12-31')
    expect(bumpDate('2024-03-01',-1)).toBe('2024-02-29')
    const week=learningWeek('2027-01-01',d=>({focusMs:d==='2026-12-31'?90000:0}))
    expect(week.map(d=>d.date)).toEqual(['2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30','2026-12-31','2027-01-01'])
    expect(week[5].focusMs).toBe(90000)
  })
  it('同名分开，重复来源不多计，已归档不计入进度',()=>{
    const rows=planRows([...tasks,tasks[0]],'2027-01-01')
    expect(rows.map(t=>t.id).sort()).toEqual(['1','2','5'])
    expect(summarizeDay(rows)).toMatchObject({done:1,total:3,left:2})
    expect(summarizeDay([])).toMatchObject({done:0,total:0,left:0})
  })
  it('超时旧回调、别的日期、同名、已完成及归档均不能再勾',()=>{
    expect(resolveCompletion(tasks,tasks[0])).toBe('1')
    for(const t of [tasks[1],tasks[3],{...tasks[4],date:'2027-01-02'}, {...tasks[0],title:'已换内容'}, {title:'物理'}]) expect(resolveCompletion(tasks,t)).toBeNull()
    expect(resolveCompletion([...tasks,tasks[0]],tasks[0])).toBeNull()
  })
  it('导入的只读课程不进清单，不能勾选',()=>{
    const lecture={...tasks[0],imported:true,importSource:'file'}
    expect(planRows([lecture,tasks[1]],lecture.date)).toEqual([tasks[1]])
    expect(resolveCompletion([lecture],lecture)).toBeNull()
  })
  it('不会把已跳过、原生日历与示例项带入复盘',()=>{
    const excluded=[{skipped:true},{_native:true},{isExample:true},{read_only:true}]
    for (const flags of excluded) expect(planRows([{...tasks[0],...flags}],tasks[0].date)).toEqual([])
  })
})
