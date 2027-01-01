import React, { useState } from 'react'
import { Check, Hourglass, Layers3, Waves } from 'lucide-react'

const choices = [
  ['classic','番茄','番茄倒计时',Hourglass],
  ['flow','心流','心流正计时',Waves],
  ['block','分段','分段学习',Layers3],
]

export function Methods({state,send}) {
  return <div className="dg-methods" role="group" aria-label="专注方式">
    {choices.map(([id,name,label,Icon])=><button key={id} data-method={id} aria-label={label}
      aria-pressed={state.mode===id} onClick={()=>send('configure',{mode:id})}><Icon size={14}/>{name}</button>)}
  </div>
}

export function Durations({state,send}) {
  const [draft,setDraft]=useState(null)
  const block=state.mode==='block'
  const current=block?state.blockMinutes:state.minutes
  const presets=block?[30,45,60,90]:[15,25,45,60]
  const valid=typeof draft==='string' && /^\d{1,3}$/.test(draft) && +draft>0 && +draft<=180
  const choose=minutes=>{send('configure',{minutes});setDraft(null)}
  if(state.mode==='flow')return <div className="dg-flow-hint">自主收尾 · 每专注 5 分钟攒 1 分钟休息</div>
  return <>
    <div className="dg-durations" role="group" aria-label="分钟">
      {presets.map(n=><button key={n} aria-pressed={current===n} aria-label={'专注 '+n+' 分钟'} onClick={()=>choose(n)}>
        {n}<small>分</small></button>)}
      <button aria-label="自定义专注时长" aria-expanded={draft!==null}
        aria-pressed={!presets.includes(current)} onClick={()=>setDraft(draft===null?String(current):null)}>
        {presets.includes(current)?'自定':current+' 分'}
      </button>
    </div>
    {draft!==null&&<form className="dg-minutes-edit" onSubmit={e=>{e.preventDefault();if(valid)choose(+draft)}}
       onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')setDraft(null)}}>
      <input autoFocus type="number" inputMode="numeric" min={1} max={180} step={1} aria-label="自定分钟数"
        onFocus={e=>e.target.select()} value={draft} onChange={e=>setDraft(e.target.value)}/>
      <span>{valid?'分钟':'1–180 分钟'}</span>
      <button type="button" onClick={()=>setDraft(null)}>取消</button>
      <button type="submit" disabled={!valid}><Check size={14}/>确定</button>
    </form>}
  </>
}
