import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronUp, Coffee, Expand, GlassWater, Pause, PictureInPicture2, Play, Square, X } from 'lucide-react';
import { clockText, minutesText, studyDate } from './timer.js';
import { useStudyController } from './useStudyController.js';
import './study.css';

function Berry({ sleepy }) {
  return <svg className="dg-berry" viewBox="0 0 104 94" aria-hidden="true">
    <ellipse cx="52" cy="86" rx="35" ry="5" fill="currentColor" opacity=".08"/>
    <g className="dg-berry-body">
      <path fill="#f76f58" d="M52 23C31 9 5 25 7 54C9 79 31 88 52 82C77 89 99 75 97 49C96 24 73 10 52 23Z"/>
      <path fill="#e55a47" d="M9 61Q31 83 62 75Q89 70 97 46C100 74 78 89 52 82Q19 88 9 61Z"/>
      <path fill="#458361" d="M51 20Q58 7 77 9L63 20Q76 17 86 29Q68 31 57 27L50 37L42 27Q28 32 19 28Q25 19 40 20Q30 13 31 7Q45 7 51 20Z"/>
      <path d="M51 20Q51 11 47 6" fill="none" stroke="#2b6e50" strokeWidth="6" strokeLinecap="round"/>
      <path d="M16 44Q17 36 25 34" stroke="#ffe3ba" strokeLinecap="round" strokeWidth="6" fill="none"/>
      {sleepy ? <path d="M30 54Q35 59 40 54M64 54Q69 59 74 54" fill="none" stroke="#432626" strokeWidth="3" strokeLinecap="round"/>
      : <g fill="#392527" className="dg-berry-eyes"><ellipse cx="35" cy="53" rx="3.4" ry="5"/><ellipse cx="69" cy="53" rx="3.4" ry="5"/></g>}
      <path d="M47 60Q52 66 57 60" fill="none" stroke="#432626" strokeWidth="3" strokeLinecap="round"/>
      <g fill="#ffae98"><ellipse cx="25" cy="61" rx="7" ry="4"/><ellipse cx="79" cy="61" rx="7" ry="4"/></g>
    </g>
  </svg>;
}

const offsetDay = (date, delta) => {
  const d = new Date(date + 'T12:00:00');
  d.setDate(d.getDate()+delta);
  return studyDate(d);
};

function Review({ days, today }) {
  const [chosen,setChosen] = useState(null);
  const date = chosen ?? today;
  const day = days[date];
  const cups = Math.floor((day?.rounds ?? 0) / 4);
  return <section className="dg-study-log" aria-label="专注复盘">
    <div className="dg-study-row">
      <button aria-label="前一天" onClick={() => setChosen(offsetDay(date,-1))}><ArrowLeft size={15}/></button>
      <button onClick={() => setChosen(null)}>{date === today ? '今天' : date}</button>
      <button aria-label="后一天" disabled={date >= today} onClick={() => setChosen(offsetDay(date,1))}><ArrowRight size={15}/></button>
    </div>
    <div className="dg-study-pairs">
      <span>专注 <b>{minutesText(day?.focusMs ?? 0)}</b></span>
      <span>休息 <b>{minutesText(day?.restMs ?? 0)}</b></span>
      <span>推迟 <b>{minutesText(day?.deferredMs ?? 0)}</b></span>
      <span>收获 <b>{day?.rounds ?? 0} 颗 · {cups} 杯</b></span>
    </div>
    {day?.tasks?.map(t => <div className="dg-study-line" key={t.id}>
      <span title={t.title}>{t.title}</span><b>{minutesText(t.focusMs)} · {t.rounds} 颗</b>
    </div>)}
    {day?.focusMs > 0 && <p className="dg-study-award">
      {cups > 0 ? '番茄满杯' : day.rounds > 0 ? '第一颗番茄' : '迈出第一步'}
      {day.restMs >= 300000 && ' · 劳逸有度'}{day.focusMs >= 7200000 && ' · 专注两小时'}
    </p>}
  </section>;
}

function Immersive({ children, close }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal?.();
    return () => dialog?.close?.();
  }, []);
  return createPortal(<dialog ref={ref} aria-label="沉浸专注" className="dg-study-immersive" onCancel={close}>
    <button className="dg-study-exit" aria-label="退出沉浸" onClick={close}><X size={22}/></button>
    {children}
  </dialog>,document.body);
}

export default function StudyPanel({tasks = [], hidden = false, onComplete, onOpen}) {
  const [selectedId,setSelectedId] = useState('');
  const [immersive,setImmersive] = useState(false);
  const [review,setReview] = useState(false);
  const pending = tasks.filter(task => task && !task.completed && !task.archived && !task.deleted && task.id != null);
  const selected = pending.find(t => String(t.id) === selectedId) ?? null;
  const {state:s,send,unsaved,desktop} = useStudyController({selected,onOpen,setImmersive});
  if (hidden && !immersive) return null;
  if (s.readError) return <section className="dg-study" role="alert">专注记录暂时无法读取。已暂停计时，请重启后重试。</section>;
  const focus = s.phase === 'focus';
  const rest = s.phase === 'break';
  const timed = focus || rest;
  const choice = s.phase === 'choice';
  const ready = s.phase === 'ready';
  const matching = s.task?.date ? pending.filter(t => t.id === s.task.id) : [];
  const current = matching.length === 1 && matching[0].date === s.task.date && matching[0].title === s.task.title
    ? matching[0] : null;
  const today = studyDate();
  const data = s.days[today];
  const rounds = data?.rounds ?? 0;
  const paid = choice && rounds > 0 && rounds % 4 === 0;
  const mode = choice ? (paid ? '番茄汁 +1 杯' : '收获 +1 颗') : ready ? '休息结束'
    : timed ? (s.running ? (rest ? '休息中' : '专注中') : '已暂停') : '番茄专注';
  const controls = <div className="dg-study-controls">
    {timed ?
      <><button className="dg-study-primary" onClick={()=>send(s.running?'pause':'resume')}>
        {s.running ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}
        {s.running ? '暂停' : '继续'}
      </button>
      <button onClick={()=>send('stop')}><Square size={13} fill="currentColor"/>结束</button></>
      : <>
        {s.bankMs > 0 && <button className={choice ? 'dg-study-primary' : ''} onClick={()=>send('rest')}>
          <Coffee size={16}/>休息 {clockText(s.bankMs)}
        </button>}
        <button className={choice ? '' : 'dg-study-primary'} onClick={()=>choice || ready ? send('continue') : send('start',selected)}>
          <Play size={14} fill="currentColor"/>{choice ? '继续学习' : ready ? '下一轮' : '开始专注'}
        </button>
      </>}
    {(choice || ready) && <button aria-label="结束本次" title="结束本次" className="dg-study-small" onClick={()=>send('stop')}><X size={15}/></button>}
  </div>;

  const card = <section className={'dg-study' + (rest || ready ? ' dg-study-mint' : '')} aria-label="番茄专注">
    <div className="dg-study-row">
      <h2 aria-live="polite">{mode}</h2>
      <div className="dg-study-tools">
        {desktop && <button aria-label="悬浮时钟" aria-pressed={s.pinned} title={s.pinned?'收起悬浮钟':'打开悬浮钟'} onClick={()=>send(s.pinned?'unpin':'pin')}><PictureInPicture2 size={17}/></button>}
        {!immersive && <button aria-label="沉浸专注" title="沉浸专注" onClick={()=>setImmersive(true)}><Expand size={16}/></button>}
      </div>
    </div>
    <div className="dg-study-face">
      <Berry sleepy={rest || (timed && !s.running)}/>
      <div>
        <div className="dg-study-clock" role="timer">{clockText(s.leftMs)}</div>
        <span>{!rest && s.bankMs > 0 ? '可休 ' + clockText(s.bankMs) : rest ? '合计 ' + clockText(s.totalMs) : '第 ' + (rounds + 1) + ' 轮'}</span>
      </div>
    </div>
    <div className="dg-study-track"><span style={{width:100*(1-s.leftMs/s.totalMs)+'%'}}/></div>
    {s.phase === 'idle' ?
      <div className="dg-study-picker"><select value={selected ? selectedId : ''} aria-label="关联计划" onChange={e=>setSelectedId(e.target.value)}>
        <option value="">自由专注</option>
        {pending.map(t=><option key={t.id} value={String(t.id)}>{t.title}</option>)}
      </select><ChevronDown size={15}/></div> :
      <div className="dg-study-line">
        <span title={current?.title || s.task?.title}>{current?.title || s.task?.title || '自由专注'}</span>
        {current && onComplete && !timed && <button aria-label="完成计划" onClick={()=>onComplete(current)}><Check size={15}/>完成计划</button>}
      </div>}
    {controls}
    {unsaved && <p role="alert">存储不可用，当前记录尚未保存</p>}
    <div className="dg-study-harvest">
      <div aria-label={'今日收获 ' + rounds + ' 颗番茄'} className="dg-study-fruit">
        {[0,1,2,3].map(i=><i key={i} className={i < (paid ? 4 : rounds % 4) ? 'ripe':''}/>)}
        <span title="每 4 颗番茄榨一杯汁"><GlassWater size={15}/> {Math.floor(rounds/4)} 杯</span>
      </div>
      <button aria-expanded={review} onClick={()=>setReview(v=>!v)}>{minutesText(data?.focusMs ?? 0)} · 复盘
        {review ? <ChevronUp size={14}/> : <ChevronDown size={14}/>}</button>
    </div>
    {review && <Review days={s.days} today={today}/>}
  </section>;
  return immersive && typeof document !== 'undefined' ?
    <Immersive close={()=>setImmersive(false)}>{card}</Immersive> : card;
}
