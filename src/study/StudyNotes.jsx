import React, {useState} from 'react'
import {Bookmark, ArrowRightLeft} from 'lucide-react'

const fields = [
  ['progress','进度','当前进度'],
  ['stuck','卡点','待处理'],
  ['reward','小奖励','自选奖励'],
]
export default function StudyNotes({note,block,phase,paused,onSwitch,failed,onSave}) {
  const [edited,setEdited]=useState(false)
  const [page,setPage]=useState(null)
  const show=page ?? ''
  const running=phase==='focus'&&!paused
  const quiet=phase==='break'||(running&&!block&&!failed)
  if(!note)return <p role="alert">上次记录读取失败，已保留原稿。</p>
  const update=(key,value)=>{
    setEdited(true)
    onSave({...note,[key]:value})
  }
  const flip=tab=>setPage(show===tab?'':tab)
  if(quiet&&!failed)return null
  return <div className="dg-notes" onKeyDown={e=>e.stopPropagation()}>
    {!quiet && <>
    <div className="dg-note-nav">
      <button aria-label="记录断点" aria-expanded={show==='mark'} onClick={()=>flip('mark')}><Bookmark size={14}/>便签</button>
      {(paused || phase==='choice' || phase==='ready') && <button onClick={onSwitch}><ArrowRightLeft size={14}/>换任务</button>}
    </div>
    {show==='mark'&&<div className="dg-note-fields">
      <label className="dg-first">便签
        <input aria-label="便签内容" placeholder="选填" maxLength={160}
          value={note.next??''} onChange={e=>update('next',e.target.value)}/>
      </label>
      {fields.map(([key,label,placeholder])=><label key={key}>{label}
        <input aria-label={label} placeholder={placeholder} maxLength={160}
          value={note[key]??''} onChange={e=>update(key,e.target.value)}/>
      </label>)}
    </div>}
    </>}
    {failed?<p role="alert">保存失败，重启会丢失修改。<button onClick={()=>onSave(note)}>重试</button></p>
      :!quiet && show && <small>{edited?'已存本机':'仅本机'}</small>}
  </div>
}
