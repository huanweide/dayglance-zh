import React, { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDayPlannerCtx } from '../../context/DayPlannerContext.jsx';
import {datedGroups,barRange} from './roadmap.js';
import './roadmap.css';
import { calculateGoalProgress } from '../../utils/goalProgress.js';
import { calculateProjectProgress } from '../../utils/projectProgress.js';
import { formatLocalizedDate } from '../../utils/localeFormatting.js';

const PERIODS = [
  { key: '1m', months: 1 },
  { key: '3m', months: 3 },
  { key: '6m', months: 6 },
  { key: '1y', months: 12 },
  { key: '2y', months: 24 },
];

export const DEFAULT_PERIOD = '6m';

/**
 * The Range buttons (1M–2Y). The roadmap draws them above the chart on the
 * phone; on desktop the space's toolbar holds them, so the chart is told the
 * period instead (GoalTimeline's `periodKey` / `showRange`).
 */
export const GoalRangeToggle = ({ value, onChange }) => {
  const { darkMode, textSecondary } = useDayPlannerCtx();
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1.5 flex-wrap" data-goal-range>
      <span className={`text-xs font-medium ${textSecondary} mr-1`}>{t('goals.range')}</span>
      {PERIODS.map(p => (
        <button
          key={p.key}
          type="button"
          aria-pressed={p.key === value}
          onClick={() => onChange(p.key)}
          className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
            p.key === value
              ? 'bg-emerald-700 text-white'
              : darkMode ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
          }`}
        >
          {t(p.months < 12 ? 'goals.rangeMonthsShort' : 'goals.rangeYearsShort', {
            count: p.months < 12 ? p.months : p.months / 12,
          })}
        </button>
      ))}
    </div>
  );
};

export default function GoalTimeline({goals=[],projects=[],areas=[],selectedGoalId,onSelectGoal,
  periodKey:periodProp,onPeriodChange,showRange=true,standaloneProjects=[],onSelectProject,onSelectTask}){
  const {tasks=[],unscheduledTasks=[],darkMode,openMobileEditTask}=useDayPlannerCtx()
  const {t,i18n}=useTranslation()
  const language=i18n.resolvedLanguage||i18n.language||'zh-CN'
  const [period,setPeriod]=useState(DEFAULT_PERIOD)
  const [onlyPending,setPending]=useState(false)
  const [active,select]=useState(null)
  const activeRef=useRef(null)
  const months=(PERIODS.find(p=>p.key===(periodProp??period))||PERIODS[2]).months
  const now=new Date(),yr=now.getFullYear(),mo=now.getMonth()
  const today=+new Date(yr,mo,now.getDate())
  const left=+new Date(yr,mo,1),right=+new Date(yr,mo+months,1)
  const all=useMemo(()=>[...tasks,...unscheduledTasks],[tasks,unscheduledTasks])
  const dates=useMemo(()=>datedGroups(tasks,left,right,onlyPending),[tasks,left,right,onlyPending])
  const fmt=ymd=>{
    const d=new Date(ymd+'T12:00:00')
    return isNaN(+d)?'':formatLocalizedDate(d,{month:'short',day:'numeric',...(d.getFullYear()!==yr?{year:'numeric'}:{})},language)
  }
  const ticks=Array.from({length:months},(_,i)=>{
    const d=new Date(yr,mo+i,1)
    return {x:100*(d-left)/(right-left),label:formatLocalizedDate(d,{month:'short',...(d.getMonth()===0?{year:'numeric'}:{})},language)}
  })
  const groups=new Map()
  function put(id,name,row){
    if(!groups.has(id))groups.set(id,{id,name,rows:[]})
    groups.get(id).rows.push(row)
  }
  const ordered=[...areas].sort((a,b)=>(a.order??0)-(b.order??0))
  const visibleGoals=goals.map(g=>({item:g,geo:barRange(g,left,right)})).filter(r=>r.geo)
  for(const area of [...ordered,null]){
    for(const r of visibleGoals){
      const a=ordered.find(x=>x.id===r.item.areaId)
      if((a??null)!==area)continue
      const count=projects.filter(p=>p.goalId===r.item.id&&p.status!=='archived').length
      put('area-'+(a?.id??'_'),a?.name||t('goals.title','目标'),{...r,count,progress:calculateGoalProgress(r.item.id,projects,all)})
    }
  }
  const tiers=[['short',t('goals.tierShort','短期项目')],['mid',t('goals.tierMid','中期项目')],['long',t('goals.tierLong','长期项目')],['open',t('goals.tierOpen','未排期项目')]]
  const byTier=standaloneProjects.filter(p=>p&&!p.goalId&&p.status!=='archived').map(item=>{
    const days=item.targetDate?Math.round((Date.parse(item.targetDate+'T00:00:00')-today)/86400000):null
    return {item,geo:barRange(item,left,right),project:true,tier:days==null?'open':days>=90?'long':days>=30?'mid':'short'}
  })
  for(const [id,name] of tiers){
    for(const r of byTier)if(r.geo&&r.tier===id)put(id,name,{...r,progress:calculateProjectProgress(r.item.id,all)})
  }
  const present=byTier.find(r=>r.item.id===active&&r.geo)
  const outside=goals.length-visibleGoals.length
  const taskCount=dates.reduce((n,d)=>n+d.items.length,0)
  return <section className={'dg-map'+(darkMode?' night':'')} data-roadmap>
    {showRange && <GoalRangeToggle value={periodProp??period} onChange={onPeriodChange??setPeriod}/>}
    {!!groups.size && <div className="map-board">
      <div className="map-columns map-axis">
        <strong>{yr} · {months<12?mo+1+' 月起':'年度计划'}</strong>
        <div className="map-ticks" data-count={months}>{ticks.map(({x,label},i)=>
          <span key={i} style={{left:x+'%'}}>{label}</span>)}</div>
      </div>
      {[...groups.values()].map(group=><section key={group.id} className="map-band">
        <h3>{group.name}<small>{group.rows.length}</small></h3>
        {group.rows.sort((a,b)=>a.geo.start-b.geo.start).map(({item,geo,progress,project,count})=>{
          const pct=Math.min(100,Math.max(0,Math.round((progress||0)*100)))
          const end=item.targetDate?fmt(item.targetDate):t('goals.noTarget')
          const chosen=project?item.id===active:item.id===selectedGoalId
          return <button key={item.id} className="map-columns map-project" type="button"
            data-project-bar={project?item.id:undefined} aria-pressed={chosen} ref={project&&chosen?activeRef:null}
            title={[item.title,item.startDate&&fmt(item.startDate),end].filter(Boolean).join(' · ')}
            onClick={()=>{if(project){select(item.id);onSelectProject?.(item.id)}else onSelectGoal?.(item.id)}}>
            <span className="map-label"><strong>{item.title}</strong>
              <small>{item.startDate?fmt(item.startDate)+' – ':''}{end}{count>0?' · '+t('goals.projectCount',{count}):''}</small></span>
            <span className="map-track" aria-hidden="true">
              {ticks.map(({x},i)=><i key={i} style={{left:x+'%'}}/>)}
              <span className="map-range" data-open={geo.open} style={{left:geo.left+'%',width:geo.width+'%'}}><i style={{width:pct+'%'}}/></span>
              <span className="map-today" style={{left:(today-left)/(right-left)*100+'%'}}/>
            </span>
            <b>{pct}%</b>
          </button>
        })}
      </section>)}
      {present&&<div data-project-card className="map-selected">
        <b>{present.item.title}</b>
        <button data-project-locate onClick={()=>{activeRef.current?.scrollIntoView({block:'center'});activeRef.current?.focus()}}>{t('goals.locate','定位')}</button>
        <button aria-label="收起" onClick={()=>select(null)}>×</button>
      </div>}
    </div>}
    {outside>0 && <small>{t('goals.goalsOutsideRange',{count:outside})}</small>}
    {(taskCount>0 || onlyPending) && <section className="map-diary">
      <div className="map-diary-top"><h3>{t('goals.tierTasks','考试与日程')}<small>{taskCount}</small></h3>
        <button type="button" aria-pressed={onlyPending} onClick={()=>setPending(v=>!v)}>{onlyPending?'显示全部':'只看未完'}</button>
      </div>
      {dates.map(({date,items})=>{
        const d=new Date(date+'T00:00:00')
        return <div className="map-date" key={date} data-road-date={date} data-today={+d===today}>
          <time dateTime={date}><strong>{fmt(date)}</strong><small>{+d===today?'今天':formatLocalizedDate(d,{weekday:'short'},language)}</small></time>
          <div className="map-events">{items.map(({task,slot})=>
            <button key={task.id} type="button" data-task-marker={task.id} data-done={!!task.completed}
              onClick={()=>onSelectTask?onSelectTask(task.id):openMobileEditTask?.(task,false)}>
              <span className="map-hour">{slot?.range||'全天'}</span>
              <span className="map-name">{task.title}</span>
              <i aria-label={task.completed?'已完成':'未完成'}>{task.completed?'✓':''}</i>
            </button>)}</div>
        </div>
      })}
      {taskCount===0&&<small>本期没有未完成的日程</small>}
    </section>}
    {!taskCount&&!onlyPending&&!groups.size&&<p>{t('goals.noGoalsInRange')}</p>}
  </section>
}
