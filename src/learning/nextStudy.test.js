import {describe,it,expect} from 'vitest'
import {nextStudy,studyFacts} from './nextStudy.mjs'
const date='2027-01-01'
const t={date,id:'a',title:'物理计算',startTime:'14:30',duration:60}
const older={...t,id:'b',startTime:'11:00'}
const later={...t,id:'c',startTime:'19:00'}
const clock=(h,m=0)=>new Date(2027,0,1,h,m)
const study={focusMs:4000000,tasks:[]}
const pick=(day={},rows=[older,later,t],time=clock(16))=>nextStudy(rows,{...study,...day},date,time)
describe('日历时段',()=>{
  it('不解析标题，只报当前与下一时段',()=>{
    expect(pick({},undefined,clock(14,30))).toMatchObject({id:'a',reason:'current',range:'14:30–15:30'})
    expect(pick()).toMatchObject({id:'c',reason:'upcoming'})
    expect(pick({},undefined,clock(19,59))).toMatchObject({id:'c',reason:'current'})
    expect(pick({},undefined,clock(20))).toBeNull()
    expect(pick({},[t],clock(8))).not.toHaveProperty('action')
  })
  it('不强推已过时间、重复编号、已完成任务或其他日期',()=>{
    for(const rows of [[older],[later,later],[{...later,completed:true}],[{...later,isAllDay:true}]])expect(pick({},rows)).toBeNull()
    expect(pick({},[later],new Date(2027,0,2))).toBeNull()
    expect(pick({session:{phase:'focus',running:true}})?.id).toBe('c')
  })
  it('自由计时不认领，改名或跨日不移植，兼容字符串编号',()=>{
    const tasks=[{...t,id:12,focusMs:300000,rounds:0}]
    expect(studyFacts([{...t,id:'12'}],{...study,tasks},date).unlinkedMs).toBe(3700000)
    for(const diff of [{date:'2026-12-31'},{title:'另一项'}]){
      expect(studyFacts([t],{...study,tasks:[{...t,...diff,focusMs:300000}]},date).tasks).toEqual([])
    }
  })
  it('学习汇总不携带记录正文，计时关联不能超过总时长',()=>{
    const facts=studyFacts([t],{...study,tasks:[{...t,focusMs:300000,rounds:1,notes:'private'}]},date)
    expect(facts.tasks).toEqual([{id:'a',focusMs:300000,rounds:1}])
    expect(studyFacts([t],{...study,tasks:[{...t,focusMs:5000000}]},date).tasks).toEqual([])
  })
})
