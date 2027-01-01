import {describe,it,expect} from 'vitest'
import {MINUTE,freshStudy,loadStudy,stepStudy,describeClock,studyDate} from './timer.js'

function clock(initial=freshStudy(), date='2027-01-03T09:00:00') {
  let state=initial, stamp=new Date(date).getTime()
  const act=(type,task,extra=0)=>{
    stamp+=extra
    state=stepStudy(state,{type,task},stamp)
    return state
  }
  const advance=(mins)=>{
    for(let i=0;i<mins;i++)act('tick',null,MINUTE)
    return state
  }
  return {act,advance,get:()=>state,day:()=>state.days[studyDate(stamp)],reload:()=>loadStudy({getItem:()=>JSON.stringify(state)})}
}

describe('心流和分段',()=>{
  it('正计时向下显示实际用时，倒计时向上显示剩余时间',()=>{
    const c=clock()
    c.act('configure',{mode:'flow'})
    c.act('start')
    expect(describeClock(c.act('finish',null,59999)).time).toBe('00:59')
    const b=clock()
    b.act('start')
    expect(describeClock(b.act('tick',null,1)).time).toBe('25:00')
  })
  it('到点之后再开始与结束时，不能误触继续或吞掉刚结束的提示',()=>{
    const c=clock()
    c.act('configure',{minutes:1})
    c.act('start')
    const end=c.act('stop',null,60000)
    expect(end.phase).toBe('choice')
    expect(end.notice).toContain('choice')
    expect(c.day().rounds).toBe(1)
    expect(c.act('stop').bankMs).toBe(5*MINUTE)
  })
  it('心流按实际用时正向累加，暂停、恢复、跨轮休息不能伪造番茄',()=>{
    const c=clock()
    c.act('configure',{mode:'flow'})
    expect(describeClock(c.get()).time).toBe('00:00')
    c.act('start')
    c.advance(26)
    c.act('pause')
    expect(describeClock(c.reload())).toMatchObject({mode:'flow',phase:'focus',time:'26:00',running:false})
    c.act('resume',null,5*MINUTE)
    c.advance(4)
    expect(c.act('finish')).toMatchObject({phase:'choice',bankMs:6*MINUTE})
    expect(c.day()).toMatchObject({focusMs:30*MINUTE,rounds:0})
    expect(c.act('finish').bankMs).toBe(6*MINUTE)
    c.act('continue')
    expect(describeClock(c.get()).time).toBe('00:00')
    c.advance(10)
    expect(c.act('finish').bankMs).toBe(8*MINUTE)
    expect(c.act('rest').leftMs).toBe(8*MINUTE)
    expect(c.advance(8).phase).toBe('ready')
    expect(c.day().restMs).toBe(8*MINUTE)
    expect(c.day().deferredMs).toBe(6*MINUTE)
  })
  it('两种倒计时分别记忆。分段到点可继续，主动中断不白送奖励',()=>{
    const c=clock()
    c.act('configure',{minutes:45})
    expect(c.act('configure',{mode:'block'}).leftMs).toBe(90*MINUTE)
    c.act('configure',{minutes:30})
    c.act('start')
    c.advance(5)
    c.act('stop')
    expect(c.day().rounds).toBe(0)
    expect(c.act('configure',{mode:'classic'}).leftMs).toBe(45*MINUTE)
    expect(c.act('configure',{mode:'block'}).leftMs).toBe(30*MINUTE)
    c.act('start')
    expect(c.advance(30)).toMatchObject({phase:'choice',bankMs:5*MINUTE})
    expect(c.day()).toMatchObject({rounds:1,focusMs:35*MINUTE})
  })
  it('心流跨午夜分账，短于一分钟只留用时，旧余量不丢',()=>{
    const c=clock({...freshStudy(),bankMs:300000},'2027-01-03T23:59:45')
    c.act('configure',{mode:'flow'})
    c.act('start')
    const end=c.act('finish',null,30000)
    expect(end.days['2027-01-03'].focusMs).toBe(15000)
    expect(end.days['2027-01-04'].focusMs).toBe(15000)
    expect(end.bankMs).toBe(300000)
  })
})

describe('专注时长',()=>{
  it('设置 37 分钟，自定时长跨轮、休息后和重启均保留，运行中修改无效',()=>{
    const c=clock()
    c.act('configure',{minutes:37})
    expect(describeClock(c.get()).time).toBe('37:00')
    c.act('start')
    c.advance(2)
    c.act('configure',{minutes:65})
    expect(c.reload()).toMatchObject({running:false,leftMs:35*MINUTE,totalMs:37*MINUTE})
    expect(c.advance(35)).toMatchObject({phase:'choice',bankMs:5*MINUTE})
    expect(c.act('continue').leftMs).toBe(37*MINUTE)
    c.advance(37)
    c.act('rest')
    c.advance(10)
    expect(c.act('continue').leftMs).toBe(37*MINUTE)
    expect(c.act('stop').totalMs).toBe(37*MINUTE)
  })
  it('拒绝无效输入，1 和 180 可用；旧存档依旧按原来 25 分钟恢复',()=>{
    const c=clock()
    for(const minutes of [0,-1,181,NaN,'60',1.5,null])expect(c.act('configure',{minutes}).leftMs).toBe(25*MINUTE)
    for(const minutes of [1,180])expect(c.act('configure',{minutes}).leftMs).toBe(minutes*MINUTE)
    const old={v:1,phase:'focus',task:null,leftMs:41000,totalMs:25*MINUTE,bankMs:120000,earnedMs:0,days:{}}
    const d=clock(loadStudy({getItem:()=>JSON.stringify(old)}))
    d.act('resume')
    expect(d.advance(1)).toMatchObject({phase:'choice',bankMs:7*MINUTE})
    expect(d.act('continue').totalMs).toBe(25*MINUTE)
  })
})
