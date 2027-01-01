import React,{useEffect,useState} from 'react'
import {ChevronLeft,ChevronRight,Leaf,NotebookPen} from 'lucide-react'
import {loadStudy} from '../study/timer.js'
import {bumpDate,summarizeDay} from './overview.js'
import {bounds,displayTime,movePeriod,recap} from './recap.js'
import ActivityRing from './ActivityRing.jsx'
import {DayReviewPanel} from '../components/month/DayPlanReviewPanel.jsx'
import {readDayMarks,setDayMark,writeDayMarks} from '../utils/dayMarks.js'
import './grove.css'

const periods={day:'日',week:'周',month:'月',year:'年'}
const short=d=>d.slice(5).replace('-','.')
const tag=(d,today)=>d===today?'今天':short(d)
function rangeLabel(period,from,to){
  if(period==='year')return from.slice(0,4)+' 年'
  if(period==='month')return from.slice(0,4)+' 年 '+Number(from.slice(5,7))+' 月'
  if(period==='day')return from.replaceAll('-','.')
  return (from.slice(0,4)===to.slice(0,4)?short(from):from.replaceAll('-','.'))+' – '+to.replaceAll('-','.')
}
function Journal({from,to,date,today,choose,rows}){
  const [marks,setMarks]=useState(()=>readDayMarks('review'))
  const [failed,setFailed]=useState(false)
  const [unsaved,setUnsaved]=useState(null)
  const entry=marks[date]
  const {done,total}=summarizeDay(rows)
  useEffect(()=>{
    const sync=()=>setMarks(readDayMarks('review'))
    window.addEventListener('daymarks:change',sync)
    window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener('daymarks:change',sync);window.removeEventListener('storage',sync)}
  },[])
  function save(kind,text,rating){
    const fresh=readDayMarks('review')
    const previous=fresh[date]
    if(rating) fresh[date]={...previous,outcome:previous?.outcome===rating?'':rating}
    const next=setDayMark(fresh,date,rating?(previous?.text??''):text)
    writeDayMarks('review',next)
    const saved=readDayMarks('review')
    const bad=JSON.stringify(saved[date])!==JSON.stringify(next[date])
    setFailed(bad)
    setUnsaved(bad?{date,text:next[date]?.text||''}:null)
    setMarks(saved)
  }
  const others=Object.entries(marks).filter(([d,e])=>d>=from && d<=to && d!==date && (e?.text||e?.outcome)).sort(([a],[b])=>b.localeCompare(a))
  return <article className="learn-card grove-journal">
    <div className="grove-note-top"><h2><NotebookPen size={18}/>复盘与笔记</h2>
      <div className="grove-rating" role="group" aria-label="今日输赢">
        {[['win','赢'],['loss','输']].map(([k,label])=><button key={k} aria-pressed={entry?.outcome===k} onClick={()=>save('review',null,k)}>{label}</button>)}
      </div>
    </div>
    <div className="grove-edit">
      <input type="date" aria-label="复盘日期" value={date} max={today} onChange={e=>{if(e.target.value && e.target.value<=today)choose(e.target.value)}}/>
      <span className="learn-muted">{total?'计划完成 '+done+' / '+total:'当天无计划'}</span>
    </div>
    <DayReviewPanel key={date} dateStr={date} reviewText={unsaved?.date===date?unsaved.text:entry?.text||''} onSave={save}/>
    {failed&&<p role="alert">本机未能保存，请先复制笔记。</p>}
    {others.map(([d,e])=><button key={d} className="grove-note" onClick={()=>choose(d)}>
      <b>{tag(d,today)}{e.outcome==='win'?' · 赢':e.outcome==='loss'?' · 输':''}</b><span>{e.text}</span>
    </button>)}
  </article>
}

export default function Achievements({date,today,choose,rows,tick}){
  const [period,setPeriod]=useState('day')
  const daily=period==='day'
  const ledger=React.useMemo(()=>loadStudy(),[tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const data=recap(ledger.days,period,date)
  const {from,to}=data
  const atPresent=to>=today
  const back=n=>{
    const next=movePeriod(period,date,n)
    choose(next>today?today:next)
  }
  const [monday]=bounds('week',date)
  const week=Array.from({length:7},(_,i)=>bumpDate(monday,i))
  const peak=Math.max(1,...week.map(d=>ledger.days[d]?.focusMs||0))
  const heading={day:'当日',week:'本周',month:'本月',year:'本年'}[period]
  const label=atPresent?heading:'该'+periods[period]
  return <div className="grove" data-period={period}>
    <article className="learn-card grove-overview">
      <div className="grove-toolbar">
        <div className="grove-periods" role="group" aria-label="回顾范围">
          {Object.entries(periods).map(([p,l])=><button key={p} aria-label={'每'+l+'回顾'} aria-pressed={p===period} onClick={()=>setPeriod(p)}>{l}</button>)}
        </div>
        <div className="grove-range">
          <button aria-label={'上一'+periods[period]} onClick={()=>back(-1)}><ChevronLeft size={17}/></button>
          <button title="回到今天" onClick={()=>choose(today)}>{rangeLabel(period,from,to)}</button>
          <button aria-label={'下一'+periods[period]} disabled={atPresent} onClick={()=>back(1)}><ChevronRight size={17}/></button>
        </div>
      </div>
      {ledger.readError?<p role="alert">专注记录暂时无法读取</p>:<>
        <ActivityRing key={period+from} data={{...data,label}} todayMs={ledger.days[daily?date:today]?.focusMs||0} daily={daily}
          centerLabel={daily && date!==today?short(date)+' 专注':'今天专注'}/>
        <div className="grove-facts">
          <span><Leaf size={14}/>{data.count} 天有专注</span><span>{data.rounds} 颗番茄</span>
          <span>{Math.floor(data.rounds/4)} 杯番茄汁</span><span>休息 {displayTime(data.restMs)}</span>
        </div>
        {period==='week'&&<div className="learn-bars" aria-label="周内每日专注">
          {week.map((d,i)=><button key={d} disabled={d>today} aria-pressed={d===date} data-active={d===date} aria-label={d+' '+displayTime(ledger.days[d]?.focusMs||0)} onClick={()=>{choose(d);setPeriod('day')}}>
            <small>{d===today?'今天':'周'+'一二三四五六日'[i]}</small>
            <div><i style={{height:100*(ledger.days[d]?.focusMs||0)/peak+'%'}}/></div>
            <small>{Number(d.slice(-2))} 日</small>
          </button>)}
        </div>}
      </>}
    </article>
    <Journal {...{from,to,date,today,choose,rows}}/>
  </div>
}
