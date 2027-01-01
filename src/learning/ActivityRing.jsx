import React,{useId,useState,useLayoutEffect,useRef} from 'react'
import {tomatoAsset} from '../components/Tomato.jsx'
import {ringLayout} from './ringLayout.js'
import {displayTime} from './recap.js'

const colors=['#ef604e','#5ea583','#f4bf5a','#749bd6','#a68acd','#76bab9','#dd789b','#a4b967','#c28862','#65816e']
const tau=Math.PI*2
const point=(r,a,y=0)=>[180+r*Math.cos(a),124+.71*r*Math.sin(a)+y].join(' ')
const arc=(r,a,b,dir,y=0)=>'A'+[r,.71*r,0,Math.abs(b-a)>Math.PI?1:0,dir].join(' ')+' '+point(r,b,y)
function sector(a,b){
  return 'M'+point(152,a)+arc(152,a,b,1)+'L'+point(92,b)+arc(92,b,a,0)+'Z'
}
function wall(r,a,b){
  return 'M'+point(r,a)+arc(r,a,b,1)+'L'+point(r,b,20)+arc(r,b,a,0,20)+'Z'
}
function face(a) {
  return 'M'+point(92,a)+'L'+point(152,a)+'L'+point(152,a,20)+'L'+point(92,a,20)+'Z'
}

export default function ActivityRing({data,todayMs,daily=false,centerLabel='今天专注'}) {
  const id='ring'+useId().replace(/:/g,'')
  const [selected,select]=useState(null)
  const [hover,setHover]=useState(null)
  const stage=useRef(null)
  const [size,resize]=useState({width:760,heights:[]})
  useLayoutEffect(()=>{
    const box=stage.current
    if(!box)return
    const buttons=[...box.querySelectorAll('[data-activity-label]')]
    const measure=()=>{
      const width=box.clientWidth
      if(!width)return
      const heights=buttons.map(el=>el.offsetHeight)
      resize(prev=>prev.width===width && heights.length===prev.heights.length &&
        heights.every((n,i)=>n===prev.heights[i])?prev:{width,heights})
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(box)
    buttons.forEach(el=>observer.observe(el))
    return ()=>observer.disconnect()
  },[data.parts.length])
  const empty=!data.parts.length
  const rows=empty?[{name:'暂无记录',ms:1}]:data.parts
  const active=hover??selected
  const highlight=rows.some(row=>row.name===active)
  let cursor=-Math.PI/2
  const slices=rows.map(({name,ms},i)=>{
    const angle=tau*ms/(data.focusMs||1)
    const gap=rows.length===1?0.000001:Math.min(.014,angle*.085)
    const a=cursor+gap,b=cursor+angle-gap
    cursor+=angle
    const sides=[]
    // 只投影看得见的外侧前半和内侧后半，按视线深度绘制。
    for(const [start,end,r] of [[-Math.PI,0,92],[0,Math.PI,152],[Math.PI,tau,92]]){
      const u=Math.max(a,start),v=Math.min(b,end)
      if(v>u)sides.push(wall(r,u,v))
    }
    if(rows.length>1)sides.push(face(a),face(b))
    return {name,ms,a,b,sides,color:empty?'var(--line)':colors[i%colors.length],idx:i}
  })
  const focus=s=>select(selected===s.name?null:s.name)
  const interactions=s=>empty?{}:{onMouseEnter:()=>setHover(s.name),onMouseLeave:()=>setHover(null),onClick:()=>focus(s)}
  const {width,height,cx,cy,radius,column,labels,compact}=ringLayout(size.width,empty?[]:slices,size.heights)
  const center=displayTime(todayMs)
  const tight=radius<108
  const shortTime=ms=>displayTime(ms).replaceAll(' ','').replace('小时','时').replace('分钟','分')
  const time=tight && todayMs>=60000 ? [Math.floor(todayMs/3600000),Math.floor(todayMs/60000)%60].map(n=>String(n).padStart(2,'0')).join(':') : center
  return <div className="grove-ring-wrap">
    <div className="grove-details">
      {!daily && <div className="grove-total"><span>{data.label}专注</span><strong>{displayTime(data.focusMs)}</strong></div>}
      {empty && <span className="learn-muted">这段时间还没有专注记录</span>}
    </div>
    <div className="grove-stage" ref={stage} style={{height}} data-compact={compact}>
    <svg className="grove-ring" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={'专注分布，'+centerLabel+' '+center}>
      <title>{centerLabel+' '+center}</title>
      <defs>
        <linearGradient id={id+'-top'} x1="0" y1="0" x2=".22" y2="1">
          <stop stopColor="#fff" stopOpacity=".36"/><stop offset=".56" stopColor="#fff" stopOpacity=".03"/><stop offset="1" stopColor="#fff" stopOpacity=".17"/>
        </linearGradient>
        <linearGradient id={id+'-wall'} x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#112b23" stopOpacity=".32"/><stop offset=".42" stopColor="#112b23" stopOpacity=".12"/><stop offset="1" stopColor="#112b23" stopOpacity=".38"/>
        </linearGradient>
        <filter id={id+'-soft'} x="-25%" y="-60%" width="150%" height="220%"><feGaussianBlur stdDeviation="8"/></filter>
      </defs>
      <g transform={`translate(${cx} ${cy}) scale(${radius/152}) translate(-180 -124)`}>
      <ellipse cx="180" cy="156" rx="140" ry="95" fill="#12392a" opacity=".12" filter={'url(#'+id+'-soft)'}/>
      <ellipse cx="180" cy="137" rx="93" ry="68" fill="var(--paper)"/>
      {slices.slice().sort((p,q)=>Math.sin((p.a+p.b)/2)-Math.sin((q.a+q.b)/2)).map(s=>
        <g key={s.name} className="grove-slice" data-active={highlight&&active===s.name}
          opacity={highlight && s.name!==active ? .65 : 1} {...interactions(s)}>
          <title>{empty?s.name:s.name+' · '+displayTime(s.ms)}</title>
          {s.sides.map((path,i)=><g key={i}><path d={path} fill={s.color}/><path d={path} fill={'url(#'+id+'-wall)'}/></g>)}
          <path d={sector(s.a,s.b)} fill={s.color} stroke={s.color} strokeWidth=".6"/>
          <path d={sector(s.a,s.b)} fill={'url(#'+id+'-top)'} stroke="#ffffff" strokeOpacity=".3" strokeWidth="1"/>
        </g>)}
      </g>
      <g fill="var(--text)" pointerEvents="none" textAnchor="middle" transform={`translate(${cx} ${cy})`}>
        {!tight&&<image href={tomatoAsset(empty?'rest':'joy')} x="-16" y="-47" width="32" height="32"/>}
        <text y={tight?0:-3} fontSize={tight?10:13} fill="var(--soft)">{centerLabel}</text>
        <text y={tight?15:26} fontSize={tight?Math.min(17,radius*.22):Math.min(24,radius*1.11/Math.max(6,time.length*.86))} fontWeight="700">{time}</text>
      </g>
      {labels.map(({index,points})=>{
        const s=slices[index]
        const [x,y]=points[0]
        return <g key={s.name} className="grove-leader" data-active={active===s.name}
          style={{'--swatch':s.color}} pointerEvents="none">
          <polyline points={points.map(p=>p.join(',')).join(' ')} fill="none" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx={x} cy={y} r={compact?2.4:3.6} fill={s.color} stroke="var(--paper)" strokeWidth="1.4"/>
        </g>
      })}
    </svg>
    <div className="grove-legend" role="group" aria-label="活动明细">
      {labels.map(({index,left,top,side})=>{
        const s=slices[index]
        const pct=s.ms/data.focusMs
        const percent=pct<.01?'＜1%':pct>.99&&pct<1?'＞99%':Math.round(pct*100)+'%'
        return <button key={s.name} data-activity-label={index} data-side={side<0?'left':'right'}
          type="button" aria-pressed={s.name===selected} data-active={active===s.name}
          style={{left,top,width:column,'--swatch':s.color}} {...interactions(s)}
          aria-label={s.name+'，'+displayTime(s.ms)+'，'+percent}
          onFocus={()=>setHover(s.name)} onBlur={()=>setHover(null)}>
          <strong>{s.name}</strong>
          <span><b>{compact?shortTime(s.ms):displayTime(s.ms)}</b><small>{percent}</small></span>
        </button>
      })}
    </div>
    </div>
  </div>
}
