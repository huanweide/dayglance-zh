import {dayActivities} from '../study/activities.js'
import {studyDate} from '../study/timer.js'
import {bumpDate} from './overview.js'

const noon=d=>new Date(d+'T12:00:00')
export function bounds(period,date) {
  const a=noon(date)
  if(period==='day')return [date,date]
  if(period==='week'){
    const first=bumpDate(date,-((a.getDay()+6)%7))
    return [first,bumpDate(first,6)]
  }
  const year=a.getFullYear()
  if(period==='year')return [year+'-01-01',year+'-12-31']
  return [date.slice(0,7)+'-01',studyDate(new Date(year,a.getMonth()+1,0,12))]
}
export function movePeriod(period,date,offset) {
  if(period==='day'||period==='week')return bumpDate(date,offset*(period==='week'?7:1))
  const d=noon(date),n=d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth()+offset*(period==='year'?12:1))
  d.setDate(Math.min(n,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))
  return studyDate(d)
}

export function recap(days,period,date) {
  const [from,to]=bounds(period,date)
  const totals={from,to,focusMs:0,restMs:0,rounds:0,deferredMs:0,count:0}
  const parts=new Map()
  for(const [key,d] of Object.entries(days)){
    if(key<from||key>to)continue
    for(const field of ['focusMs','restMs','rounds','deferredMs'])totals[field]+=d[field]||0
    if(d.focusMs>0)totals.count++
    for(const {name,ms} of dayActivities(d))parts.set(name,(parts.get(name)||0)+ms)
  }
  return {...totals,parts:[...parts].map(([name,ms])=>({name,ms})).sort((a,b)=>b.ms-a.ms)}
}
export function displayTime(ms) {
  const m=Math.floor(ms/60000)
  if (ms>0&&m===0)return Math.max(1,Math.floor(ms/1000))+' 秒'
  return m>=60?Math.floor(m/60)+' 小时'+(m%60?' '+(m%60)+' 分钟':''):m+' 分钟'
}
