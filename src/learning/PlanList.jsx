import React, { useEffect, useState } from 'react'
import { Check, Play, ChevronDown } from 'lucide-react'
import Tomato from '../components/Tomato.jsx'
import DailyTaskComposer from '../components/day/DailyTaskComposer.jsx'
import { dailyPriorityMeta, isDailyPlanTask, nextDailyPriority } from '../utils/dailyTaskPlan.js'
import { summarizeDay } from './overview.js'
import { studyFacts, slotTime } from './nextStudy.mjs'

export default function PlanList({rows, date, today, ctx, start, study, suggestion}) {
  const facts=studyFacts(rows,study,date)
  const {done,total,left} = summarizeDay(rows)
  const [reveal,setReveal] = useState(false)
  const [notice,setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''),2600)
    return () => clearTimeout(id)
  },[notice])
  const row = task => {
    const meta = dailyPriorityMeta(task.priority)
    const record = facts.tasks.find(t => t.id === task.id)
    const next = suggestion?.id===task.id
    const time = slotTime(task)?.range
    const name = task.title || '未命名任务'
    const toggle = () => {
      ctx.toggleComplete(task.id,false)
      setNotice(task.completed ? '已重新打开' : left === 1 ? '清单完成 · 今日小满' : '完成一项 · 还剩 ' + (left-1) + ' 项')
    }
    return (
      <li className={'learn-row' + (task.completed ? ' checked' : '')} data-next={next||undefined} data-today-plan-task={task.id} key={task.id}>
        <button type="button" className="learn-check" role="checkbox" aria-checked={!!task.completed}
          data-daily-task-toggle={task.id} aria-label={(task.completed ? '重新打开 ' : '完成 ') + name} onClick={toggle}>
          <span>{task.completed && <Check size={14} strokeWidth={3}/>}</span>
        </button>
        <button type="button" className="learn-name" title={name} onClick={() => ctx.openMobileEditTask(task,false)}>
          <span>{name}</span>
          {((task.startTime && !task.isAllDay) || record?.focusMs > 0) && <small>
            {next && <b className="learn-action">{suggestion.reason==='current'?'当前':'接下来'} · </b>}{time}
            {record?.focusMs > 0 && (time?'  ·  ':'') + '已专注 ' + Math.floor(record.focusMs/60000) + ' 分钟'}
          </small>}
        </button>
        {isDailyPlanTask(task) && <button className="learn-priority" data-daily-task-priority={task.id}
          data-priority-badge={meta.key} title={meta.fullName + ' · 切换优先级'} aria-label={name+' '+meta.fullName+' 切换优先级'}
          onClick={() => ctx.updateDailyTaskPriority(task.id,nextDailyPriority(task.priority))}>{meta.label}</button>}
        {!task.completed && date === today &&
          <button className="learn-start" onClick={() => start(task)} aria-label={'专注 '+name} title="开始专注"><Play size={15} fill="currentColor" /></button>}
      </li>
    )
  }
  return <article className="learn-card learn-tasks" data-today-plan-panel data-plan-date={date}>
    <div className="learn-between"><h2>{date === today ? '今日计划' : '当日计划'}</h2>
      <span className="learn-muted">{done} / {total} 已完成</span>
    </div>
    <div className="learn-track" aria-label={`计划进度 ${done}/${total}`}><span style={{width: (total ? done / total * 100 : 0) + '%'}} /></div>
    <DailyTaskComposer dateStr={date} onCreate={ctx.addDailyTask} variant="inline" />
    <div role="status" className="learn-success">{notice}</div>
    {left > 0 ? <ul>{rows.filter(t=>!t.completed).map(row)}</ul> :
      <div className="learn-empty"><Tomato size={68} mood={total?'joy':'rest'}/>
        <strong>{total ? '计划已全部完成' : '还没有安排'}</strong></div>}
    {done > 0 && <>
      <button className="learn-fold" aria-expanded={reveal} onClick={() => setReveal(!reveal)}>
        <ChevronDown size={15} style={{transform:reveal ? 'rotate(180deg)' : undefined}}/> 已完成 · {done}
      </button>
      {reveal && <ul>{rows.filter(t=>t.completed).map(row)}</ul>}
    </>}
  </article>
}
