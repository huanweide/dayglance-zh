import {it,expect,describe} from 'vitest'
import {bounds,movePeriod,recap} from './recap.js'
import {freshStudy,stepStudy,readStudyDay,loadStudy,STUDY_KEY} from '../study/timer.js'
import {setDayMark} from '../utils/dayMarks.js'
import {nextStudy} from './nextStudy.mjs'
const date='2027-01-01'
const base=new Date(2027,0,1,23,59,50).getTime()
const run=(s,type,sec=0,goal)=>stepStudy(s,{type,goal},base+sec*1000)
describe('活动与时间归属',()=>{
  it.each(['classic','flow','block'])('三种计时模式 %s 共用目标和空白默认值',mode=>{
    expect(run({...freshStudy(),mode},'start',0,'   ').goal).toBe('专注学习')
    const a=run({...freshStudy(),mode},'start',0,'  线性代数  ')
    expect(a.goal).toBe('线性代数')
    const b=run(a,'pause',20)
    const disk={getItem:k=>k===STUDY_KEY?JSON.stringify(b):null}
    expect(loadStudy(disk).goal).toBe('线性代数')
    expect(JSON.stringify(readStudyDay(date,disk))).not.toContain('线性代数')
    expect(recap(b.days,'day',date).parts).toEqual([{name:'线性代数',ms:10000}])
    expect(recap(b.days,'week',date).focusMs).toBe(20000)
    expect(recap(b.days,'month',date).parts[0].ms).toBe(20000)
  })
  it('原有分项与自由专注不重复；新旧记录混合后总和守恒',()=>{
    const old={focusMs:60000,rounds:0,restMs:0,deferredMs:0,tasks:[{id:'a',title:'力学',focusMs:25000,rounds:0}]}
    const a=run({...freshStudy(),days:{[date]:old}},'start',0,'写作')
    const b=run(a,'pause',4)
    expect(recap(b.days,'year',date).parts).toEqual([{name:'专注学习',ms:35000},{name:'力学',ms:25000},{name:'写作',ms:4000}])
    expect(old.activities).toBeUndefined()
    expect(recap({},'day',date).parts).toEqual([])
  })
  it('暂停、休息不计入活动，停止后不沿用目标',()=>{
    const a=run({...freshStudy(),phase:'focus',leftMs:1000,goal:'英语'},'resume')
    const b=run(run(run(a,'tick',1),'rest',2),'pause',9)
    expect(recap(b.days,'day',date)).toMatchObject({focusMs:1000,restMs:7000,rounds:1})
    expect(run(run(b,'stop',10),'start',11).goal).toBe('专注学习')
  })
  it('周一开始，跨年、闰月、月末按日历换算',()=>{
    expect(bounds('week',date)).toEqual(['2026-12-28','2027-01-03'])
    expect(bounds('year',date)).toEqual(['2027-01-01','2027-12-31'])
    expect(bounds('month','2024-02-17')).toEqual(['2024-02-01','2024-02-29'])
    expect(movePeriod('month','2024-03-31',-1)).toBe('2024-02-29')
  })
  it('其他入口更新复盘文字不清掉自评',()=>{
    const m={[date]:{text:'过去',outcome:'win'}}
    expect(setDayMark(m,date,'新笔记')[date]).toMatchObject({text:'新笔记',outcome:'win'})
  })
  it('时段只返回时刻，没有题型推断和自动追问',()=>{
    const item={id:'t',date,title:'安培环路',startTime:'14:00',duration:40}
    const slot=nextStudy([item],{},date,new Date(2027,0,1,14,20))
    expect(slot).toMatchObject({reason:'current',range:'14:00–14:40'})
    expect(slot.action).toBeUndefined()
    expect(nextStudy([item],{},date,new Date(2027,0,1,15))).toBeNull()
  })
})
