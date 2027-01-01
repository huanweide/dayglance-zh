import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ChevronDown, Coffee, Expand, GlassWater, Pause, PictureInPicture2, Play, Square, X } from 'lucide-react';
import { Volume2, VolumeX, BellRing, PencilLine } from 'lucide-react';
import { clockText, countingUp, describeClock, minutesText, studyDate, MINUTE } from './timer.js';
import { Methods, Durations } from './MethodPicker.jsx';
import StudyNotes from './StudyNotes.jsx';
import { useStudyController } from './useStudyController.js';
import Tomato from '../components/Tomato.jsx';
import './study.css';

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

export default function StudyPanel({tasks = [], hidden = false, onComplete, onOpen, onReview, suggestion}) {
  const [selectedId,setSelectedId] = useState(null);
  const [immersive,setImmersive] = useState(false);
  const pending = tasks.filter(task => task && !task.completed && !task.archived && !task.deleted && task.id != null);
  const suggested = pending.find(t => t.id === suggestion?.id && t.date === suggestion.date && t.title === suggestion.title);
  const selected = selectedId === '' ? null : pending.find(t => String(t.id) === selectedId) ?? null;
  const {state:s,send,goalDraft,changeGoal,unsaved,desktop,preview,cue,noteKey,note,noteFailed,saveNote} = useStudyController({selected,pending,onOpen,setImmersive});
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
  const flow=s.mode==='flow';
  const block=s.mode==='block';
  const face=describeClock(s);
  const paid = !flow && choice && s.earnedMs===15*MINUTE;
  const mode = choice ? (flow ? '心流已记录' : paid ? '番茄汁 +1 杯' : '收获 +1 颗') : ready ? '休息结束'
    : timed ? (s.running ? (rest ? '休息中' : flow ? '心流中' : block ? '分段中' : '专注中') : '已暂停') : '专注时钟';
  const controls = <div className="dg-study-controls">
    {timed ?
      <><button className="dg-study-primary" onClick={()=>send(s.running?'pause':'resume')}>
        {s.running ? <Pause size={15} fill="currentColor"/> : <Play size={15} fill="currentColor"/>}
        {s.running ? '暂停' : '继续'}
      </button>
      <button onClick={()=>send(flow&&focus?'finish':'stop')}><Square size={13} fill="currentColor"/>{flow&&focus?'收尾':'结束'}</button></>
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

  const card = <section className={'dg-study' + (rest || ready || flow ? ' dg-study-mint' : '')}
    data-study-cue={cue || undefined} data-mode={s.mode} aria-label="番茄专注">
    <div className="dg-study-row">
      <h2 aria-live="polite">{mode}</h2>
      <div className="dg-study-tools">
        {s.sound && <button title="试听清音" aria-label="试听清音" onClick={preview}><BellRing size={15}/></button>}
        <button title={s.sound?'关闭清音':'开启清音'} aria-label={s.sound?'关闭清音':'开启清音'} onClick={()=>send('sound')}>
          {s.sound?<Volume2 size={17}/>:<VolumeX size={17}/>}
        </button>
        {desktop && <button aria-label="悬浮时钟" aria-pressed={s.pinned} title={s.pinned?'收起悬浮钟':'打开悬浮钟'} onClick={()=>send(s.pinned?'unpin':'pin')}><PictureInPicture2 size={17}/></button>}
        {!immersive && <button aria-label="沉浸专注" title="沉浸专注" onClick={()=>setImmersive(true)}><Expand size={16}/></button>}
      </div>
    </div>
    {s.phase==='idle' && <Methods state={s} send={send}/>}
    <div className="dg-study-face">
      <div className="dg-berry-wrap"><Tomato className="dg-berry" size={108} mood={choice || ready ? 'joy' : rest || (timed && !s.running) ? 'rest' : 'awake'}/>
        {cue && <div className="dg-glints" aria-hidden="true"><i>✦</i><i>✦</i><i>✦</i></div>}
      </div>
      <div>
        <div className="dg-study-clock" data-long={face.time.length>5} role="timer">{face.time}</div>
        <span>{!rest && s.bankMs > 0 ? '可休 ' + face.bank : rest ? '合计 ' + clockText(s.totalMs)
          : countingUp(s) ? '正计时' : block ? '分段学习' : '第 ' + (rounds + 1) + ' 轮'}</span>
      </div>
    </div>
    {s.phase==='idle' ? <Durations key={s.mode} state={s} send={send}/> :
      <div className={'dg-study-track'+(countingUp(s)?' flow':'')}><span style={{width:100*face.progress+'%'}}/></div>}
    {s.phase === 'idle' ?
      <div className="dg-study-picker"><select value={selected ? String(selected.id) : ''} aria-label="关联计划" onChange={e=>setSelectedId(e.target.value)}>
        <option value="">关联计划（可选）</option>
        {pending.map(t=><option key={t.id} value={String(t.id)}>{t.title}</option>)}
      </select><ChevronDown size={15}/></div> :
      <div className="dg-study-line">
        <span title={s.goal}>{s.goal || '专注学习'}{s.task?.title && s.task.title!==s.goal && <small> · {s.task.title}</small>}</span>
        {current && onComplete && !timed && <button aria-label="完成计划" onClick={()=>onComplete(current)}><Check size={15}/>完成计划</button>}
      </div>}
    {s.phase==='idle' && <label className="dg-goal"><PencilLine size={15}/>
      <input aria-label="专注目标" maxLength={48} placeholder="专注学习" value={goalDraft}
        onChange={e=>changeGoal(e.target.value)} onKeyDown={e=>{
          e.stopPropagation()
          if(e.key==='Enter'&&!e.nativeEvent?.isComposing){e.preventDefault();send('start',selected)}
        }}/><small>目标选填</small></label>}
    {controls}
    {focus && !s.running && !s.task && suggested && suggestion.reason==='current' && <button className="dg-attach" title="只计算继续以后的时长"
      onClick={()=>send('attach',suggested)}><PictureInPicture2 size={14}/><span>接上计划 · {suggested.title}</span></button>}
    <StudyNotes key={noteKey+'-'+s.mode+'-'+s.phase} block={block} phase={s.phase}
      note={note} onSave={value=>{if(s.phase==='idle')setSelectedId(selected?String(selected.id):'');saveNote(value);}} failed={noteFailed}
      paused={focus&&!s.running} onSwitch={()=>{send('stop'); setSelectedId(null);setImmersive(false);}}/>
    {unsaved && <p role="alert">存储不可用，当前记录尚未保存</p>}
    <div className="dg-study-harvest">
      <div aria-label={'今日收获 ' + rounds + ' 颗番茄'} className="dg-study-fruit">
        {[0,1,2,3].map(i=><Tomato key={i} size={20} mood="awake" className={i < (paid && rounds ? 4 : rounds % 4) ? 'ripe' : 'unripe'}/>)}
        <span title="每 4 颗番茄榨一杯汁"><GlassWater size={15}/> {Math.floor(rounds/4)} 杯</span>
      </div>
      {onReview && <button aria-label="打开学习复盘" onClick={()=>{setImmersive(false);onReview();}}>
        {minutesText(data?.focusMs ?? 0)} · 复盘 <ArrowRight size={14}/></button>}
    </div>
  </section>;
  return immersive && typeof document !== 'undefined' ?
    <Immersive close={()=>setImmersive(false)}>{card}</Immersive> : card;
}
