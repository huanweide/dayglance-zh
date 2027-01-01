import React,{useCallback,useEffect,useMemo,useState} from 'react'
import { ArrowLeft, Bell, CalendarDays, ChevronLeft, ChevronRight, CircleDot, LayoutGrid, Award, Settings2, Timer } from 'lucide-react'
import { useDayPlannerCtx } from '../context/DayPlannerContext.jsx'
import { FeaturesContext } from '../context/FeaturesContext.jsx'
import Achievements from './Achievements.jsx'
import StudyPanel from '../study/StudyPanel.jsx'
import { readStudyDay, minutesText } from '../study/timer.js'
import { useStudyAlerts, StudyAlertsPanel } from '../studyAlerts/StudyAlerts.jsx'
import { bumpDate, planRows, resolveCompletion } from './overview.js'
import PlanList from './PlanList.jsx'
import { nextStudy } from './nextStudy.mjs'
import Tomato from '../components/Tomato.jsx'
import './learning.css'
import './tomatoTheme.css'

const noon = date => new Date(date+'T12:00:00')
const label = (date,opts) => noon(date).toLocaleDateString('zh-CN',opts)
const weekLabel = date => label(date,{weekday:'short'})
const startClassic = () => {
  const p = new URLSearchParams(window.location.search)
  return p.has('view') || p.has('date') || p.has('task') || p.has('classic')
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
    const clock=setInterval(refresh,30000)
    return ()=>{window.removeEventListener('study:change',refresh);clearInterval(clock)}
  },[])
  const readRows=useCallback(d=>planRows(getTasksForDate(noon(d)),d),[getTasksForDate])
  const rows=useMemo(()=>readRows(date),[date,readRows])
  const todayRows=useMemo(()=>readRows(today),[today,readRows])
  const study=useMemo(()=>readStudyDay(date),[date,tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const suggestion=nextStudy(todayRows,date===today?study:readStudyDay(today),today)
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
  const clockRef=React.useRef(null)
  const start=task=>{
    window.dispatchEvent(new CustomEvent('study:start',{detail:{task}}))
    // 单列布局中时钟在日历上方，开工后回到时钟，避开固定导航。
    if(window.matchMedia?.('(max-width:760px)').matches){
      window.requestAnimationFrame(()=>clockRef.current?.scrollIntoView({block:'start'}))
    }
  }
  const classic=tab==='classic'
  const day=tab==='day'
  const homeRef=React.useRef(null)
  useEffect(()=>{if(homeRef.current)homeRef.current.scrollTop=0},[tab])
  return <>
    {classic && <>
      {children}
      <button className="learn-return" onClick={openHome}><ArrowLeft size={15}/><Tomato size={24}/> 学习首页</button>
    </>}
    <div ref={homeRef} className="learn-home" hidden={classic}>
      <header className="learn-top">
        <div className="learn-brand"><Tomato size={42}/>日历计划</div>
        <nav aria-label="学习空间">
          <button aria-pressed={day} onClick={openHome}><CircleDot/>今天</button>
          <button onClick={openCalendar}><CalendarDays/>日历</button>
          <button aria-pressed={tab==='review'} onClick={()=>{choose(today);setTab('review')}}><Award/>成就与复盘</button>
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
            <h1>{day?(date===today?'今天':label(date,{month:'long',day:'numeric'})):tab==='review'?'专注回顾':'通知与提醒'}</h1></div>
          {tab!=='alerts' && date!==today && <button className="learn-back" onClick={()=>choose(today)}>回到今天</button>}
          {day && date===today && !study.unavailable && <button className="learn-back" onClick={()=>setTab('review')}><Timer size={16}/>{minutesText(study.focusMs)}<span className="tomato-count"><Tomato size={21} mood={study.rounds?'joy':'awake'}/>{study.rounds} 枚</span></button>}
        </div>}
        <div className={day?'learn-grid':'learn-single'}>
          {day && <div className="learn-column">
            <DateRail {...{date,today,choose}}/>
            <PlanList key={date} {...{rows,date,today,ctx,start,study}} suggestion={date===today?suggestion:null}/>
          </div>}
          {tab==='review' && <Achievements {...{date,today,choose,rows,tick}}/>}
          {tab==='alerts' && <div className="learn-messages"><StudyAlertsPanel alerts={alerts} onComplete={complete}/></div>}
          <aside key="clock" className="learn-study" ref={clockRef} hidden={!day}>
            {dataLoaded && <StudyPanel tasks={todayRows} suggestion={suggestion} onComplete={complete} hidden={!day} onOpen={openHome}
              onReview={()=>{choose(today);setTab('review')}}/>}
          </aside>
        </div>
      </main>
    </div>
  </>
}
