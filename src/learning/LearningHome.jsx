import React,{useCallback,useEffect,useMemo,useState} from 'react'
import { ArrowLeft, Bell, CalendarDays, CheckCheck, ChevronLeft, ChevronRight, CircleDot, Clock3, Coffee, LayoutGrid, NotebookPen, Settings2, Sparkles, Sprout, Timer } from 'lucide-react'
import { useDayPlannerCtx } from '../context/DayPlannerContext.jsx'
import { FeaturesContext } from '../context/FeaturesContext.jsx'
import { DayReviewPanel } from '../components/month/DayPlanReviewPanel.jsx'
import { getDayMarkText, readAllDayMarks, setDayMark, writeDayMarks } from '../utils/dayMarks.js'
import StudyPanel from '../study/StudyPanel.jsx'
import { readStudyDay, minutesText } from '../study/timer.js'
import { useStudyAlerts, StudyAlertsPanel } from '../studyAlerts/StudyAlerts.jsx'
import { bumpDate, learningWeek, planRows, resolveCompletion, summarizeDay } from './overview.js'
import PlanList from './PlanList.jsx'
import './learning.css'

const noon = date => new Date(date+'T12:00:00')
const label = (date,opts) => noon(date).toLocaleDateString('zh-CN',opts)
const weekLabel = date => label(date,{weekday:'short'})
const totalFocus = days => days.reduce((n,d)=>n + d.focusMs,0)
const startClassic = () => {
  const p = new URLSearchParams(window.location.search)
  return p.has('view') || p.has('date') || p.has('task') || p.has('classic')
}

function Review({date,rows,study,choose}) {
  const days=learningWeek(date,d=>readStudyDay(d))
  const last=totalFocus(learningWeek(bumpDate(date,-7),d=>readStudyDay(d)))
  const sum=totalFocus(days)
  const scale=Math.max(...days.map(d=>d.focusMs),1)
  const [review,setReview]=useState(()=>getDayMarkText(readAllDayMarks().review,date))
  const [failed,setFailed]=useState(false)
  const save=useCallback((kind,text)=>{
    const next=setDayMark(readAllDayMarks().review,date,text)
    writeDayMarks(kind,next)
    const stored=getDayMarkText(readAllDayMarks().review,date)
    setFailed(stored!==text.trim())
    setReview(stored)
  },[date])
  const {done,total}=summarizeDay(rows)
  return <div className="learn-recap">
    <div className="learn-card">
      <div className="learn-between"><h2>近七天</h2><span className="learn-muted">{days[0].date.slice(5)} — {date.slice(5)}</span></div>
      <div className="learn-trend"><strong>{minutesText(sum)}</strong>
        <span>{last ? (sum===last?'与前七天持平':('比前七天'+ (sum>last?'多':'少') + minutesText(Math.abs(sum-last)))) : '前七天暂无记录'}</span></div>
      <div className="learn-bars">
        {days.map(d=><button key={d.date} onClick={()=>choose(d.date)} data-active={d.date===date}
          aria-label={d.date+' '+minutesText(d.focusMs)}>
          <span>{Math.floor(d.focusMs/60000)}</span>
          <div><i style={{height:(100*d.focusMs/scale)+'%'}}/></div>
          <small>{weekLabel(d.date)}</small>
        </button>)}
      </div>
      <div className="learn-muted">专注分钟 · {days.filter(d=>d.focusMs>0).length} 天有记录</div>
    </div>
    <div className="learn-card">
      <div className="learn-between"><h2>当日回顾</h2><span className="learn-muted">{done} / {total} 已完成</span></div>
      <div className="learn-facts">
        <span><Timer size={17}/>专注 <b>{minutesText(study.focusMs)}</b></span>
        <span><Sparkles size={17}/>番茄 <b>{study.rounds} 枚</b></span>
        <span><Coffee size={17}/>已休 <b>{minutesText(study.restMs)}</b></span>
        <span><Clock3 size={17}/>曾延后 <b>{minutesText(study.deferredMs)}</b></span>
      </div>
      {study.tasks?.map(t=><p key={t.id} className="learn-record"><span>{t.title || '自由专注'}</span><b>{minutesText(t.focusMs)}</b></p>)}
      <h3>未完成 · {total-done}</h3>
      {rows.filter(t=>!t.completed).map(t=><p className="learn-record" key={t.id}><span>{t.title}</span></p>)}
      {!rows.length && <span className="learn-muted">当天没有计划</span>}
      {total>0 && total===done && <span className="learn-cleared"><CheckCheck size={16}/> 全部完成</span>}
    </div>
    <div className="learn-note">
      <DayReviewPanel dateStr={date} reviewText={review} onSave={save}/>
      {failed && <span role="alert">未能保存，请先复制这段文字。</span>}
    </div>
  </div>
}

function DateRail({date,today,choose}) {
  const first=bumpDate(date,-((noon(date).getDay()+6)%7))
  return <div className="learn-week">
    <button aria-label="上一周" onClick={()=>choose(bumpDate(date,-7))}><ChevronLeft size={18}/></button>
    {Array.from({length:7},(_,i)=>{
      const day=bumpDate(first,i)
      return <button key={day} data-date={day} aria-pressed={day===date} data-today={day===today} onClick={()=>choose(day)}>
        <small>{day===today?'今天':weekLabel(day)}</small><b>{Number(day.slice(-2))}</b>
      </button>
    })}
    <button aria-label="下一周" onClick={()=>choose(bumpDate(date,7))}><ChevronRight size={18}/></button>
  </div>
}

export default function LearningHome({children}) {
  const ctx = useDayPlannerCtx()
  const [tab,setTab]=useState(()=>startClassic()?'classic':'day')
  const today=ctx.getTodayStr()
  const [selected,setSelected]=useState(null)
  const date=selected || today
  const choose=d=>setSelected(d===today?null:d)
  const [tick,setTick]=useState(0)
  const {getTasksForDate,tasks,dataLoaded,unscheduledTasks}=ctx
  const {setDesktopSpace,isVisibleForUser}=React.useContext(FeaturesContext)
  const openAlerts=useCallback(()=>{setSelected(null);setTab('alerts')},[])
  const openHome=useCallback(()=>{setSelected(null);setTab('day')},[])
  const alerts=useStudyAlerts({tasks,unscheduledTasks,getTasksForDate,isVisibleForUser,onOpen:openAlerts,ready:dataLoaded})
  useEffect(()=>{
    const refresh=()=>setTick(t=>t+1)
    window.addEventListener('study:change',refresh)
    return ()=>window.removeEventListener('study:change',refresh)
  },[])
  const readRows=useCallback(d=>planRows(getTasksForDate(noon(d)),d),[getTasksForDate])
  const rows=useMemo(()=>readRows(date),[date,readRows])
  const todayRows=useMemo(()=>readRows(today),[today,readRows])
  const study=useMemo(()=>readStudyDay(date),[date,tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const complete=task=>{
    if (!task?.date) return
    const id=resolveCompletion(readRows(task.date),task)
    if (id) ctx.toggleComplete(id,false)
  }
  const openCalendar=()=>{
    ctx.goToDate(date)
    ctx.setPlannerCalendarMode('month')
    ctx.setViewMode('month')
    ctx.setMobileViewMode('month')
    setDesktopSpace('calendar')
    ctx.setMobileActiveTab('timeline')
    setTab('classic')
  }
  const start=task=>window.dispatchEvent(new CustomEvent('study:start',{detail:{task}}))
  const classic=tab==='classic'
  const day=tab==='day'
  return <>
    {classic && <>
      {children}
      <button className="learn-return" onClick={openHome}><ArrowLeft size={16}/> 学习首页</button>
    </>}
    <div className="learn-home" hidden={classic}>
      <header className="learn-top">
        <div className="learn-brand"><span><Sprout size={21}/></span>日历计划</div>
        <nav aria-label="学习空间">
          <button aria-pressed={day} onClick={openHome}><CircleDot/>今天</button>
          <button onClick={openCalendar}><CalendarDays/>日历</button>
          <button aria-pressed={tab==='review'} onClick={()=>setTab('review')}><NotebookPen/>复盘</button>
          <button aria-pressed={tab==='alerts'} onClick={openAlerts}><Bell/>提醒</button>
        </nav>
        <div className="learn-tools">
          <button onClick={()=>setTab('classic')} title="完整工作台" aria-label="完整工作台"><LayoutGrid/><span>更多</span></button>
          <button onClick={()=>ctx.setShowSettings(true)} title="设置" aria-label="设置"><Settings2/></button>
        </div>
      </header>
      <main className={'learn-main'+(day?'':' narrow')}>
        {!classic && <div className="learn-title">
          <div><small>{label(date,{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</small>
            <h1>{day?(date===today?'今天':label(date,{month:'long',day:'numeric'})):tab==='review'?'学习复盘':'通知与提醒'}</h1></div>
          {tab!=='alerts' && date!==today && <button className="learn-back" onClick={()=>choose(today)}>回到今天</button>}
          {day && date===today && !study.unavailable && <button className="learn-back" onClick={()=>setTab('review')}><Timer size={16}/>{minutesText(study.focusMs)} · {study.rounds} 枚</button>}
        </div>}
        <div className={day?'learn-grid':'learn-single'}>
          {day && <div className="learn-column">
            <DateRail {...{date,today,choose}}/>
            <PlanList key={date} {...{rows,date,today,ctx,start,study}}/>
          </div>}
          {tab==='review' && <><DateRail {...{date,today,choose}}/>{study.unavailable ? <p role="alert">学习记录暂时不可用</p> : <Review key={date} {...{date,rows,study,choose}}/>}</>}
          {tab==='alerts' && <div className="learn-messages"><StudyAlertsPanel alerts={alerts} onComplete={complete}/></div>}
          <aside key="clock" className="learn-study" hidden={!day}>
            {dataLoaded && <StudyPanel tasks={todayRows} onComplete={complete} hidden={!day} onOpen={openHome}/>}
          </aside>
        </div>
      </main>
    </div>
  </>
}
