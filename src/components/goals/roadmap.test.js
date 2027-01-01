import {expect,it} from 'vitest'
import {barRange,datedGroups} from './roadmap.js'
const from=+new Date(2027,0,1),to=+new Date(2027,1,1)
const a={date:'2027-01-02',id:1,startTime:'10:15',title:'中文'.repeat(50),duration:60}
it('同日独立分组，按时刻对齐，排除下月首日、删除和重复行',()=>{
  const rows=datedGroups([a,{...a,id:2,startTime:'08:20'},a,{...a,id:4,date:'2027-02-01'},{...a,id:5,deleted:true},{...a,id:7,date:'2027-01-01',completed:true}],from,to)
  expect(rows.map(d=>d.date)).toEqual(['2027-01-01','2027-01-02'])
  expect(rows[1].items.map(t=>t.slot.range)).toEqual(['08:20–09:20','10:15–11:15'])
  expect(datedGroups([a,{...a,id:2,completed:true}],from,to,true)[0].items).toHaveLength(1)
})
it('含截止当天，跨月裁切和单日条都在绘图区内',()=>{
  const first=barRange({startDate:'2026-12-18',targetDate:'2027-01-01'},from,to)
  expect(first.left).toBe(0)
  expect(first.width).toBeCloseTo(100/31)
  const last=barRange({startDate:'2027-01-31'},from,to)
  expect(last.left+last.width).toBeCloseTo(100)
  expect(barRange({startDate:'2027-02-01'},from,to)).toBeNull()
})
