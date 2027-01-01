import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, create } from 'react-test-renderer';
import { renderToStaticMarkup } from 'react-dom/server';
import StudyPanel from './StudyPanel.jsx';
import { freshStudy, MINUTE, readStudyDay, STUDY_KEY } from './timer.js';

const task = {id:'known',title:'课程 <模拟>',date:'2027-01-03',completed:false};
let ui;

afterEach(() => {
  act(() => ui?.unmount());
  ui = null; vi.useRealTimers(); vi.unstubAllGlobals();
});

function mount(initial = freshStudy(), hidden = false) {
  vi.useFakeTimers();
  const saved = new Map([[STUDY_KEY, JSON.stringify(initial)]]);
  vi.stubGlobal('localStorage',{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)});
  const bus = new EventTarget();
  let fromWidget;
  const publish = vi.fn();
  bus.electronAPI = {study:{publish,onAction:cb=>{fromWidget=cb; return () => {fromWidget=null;};}}};
  vi.stubGlobal('window',bus);
  const done = vi.fn();
  act(() => { ui = create(<StudyPanel hidden={hidden} tasks={[task]} onComplete={done}/>); });
  return { bus, publish, done, widget: action => act(()=>fromWidget(action)) };
}

describe('首页专注', () => {
  it('暂停中的自由专注按日历播放键接上对应计划，不再自动出题',()=>{
    const {bus,publish,widget}=mount({...freshStudy(),phase:'focus',leftMs:15000,pinned:true})
    vi.setSystemTime(new Date(2027,0,3,10))
    act(()=>bus.dispatchEvent(new CustomEvent('study:start',{detail:{task}})))
    expect(publish.mock.lastCall[0]).toMatchObject({running:true,time:'00:15',title:'专注学习'})
    expect(publish.mock.lastCall[0].hint).toBeUndefined()
    act(()=>vi.advanceTimersByTime(11000))
    expect(publish.mock.lastCall[0].hint).toBeUndefined()
    widget('pause')
    expect(readStudyDay().tasks[0].focusMs).toBe(11000)
  })
  it.each(['番茄专注','心流正计时','分段学习'])('%s 可以带目标或直接开始',label=>{
    const {widget,publish}=mount()
    if(label!=='番茄专注')act(()=>ui.root.findByProps({'aria-label':label}).props.onClick())
    act(()=>ui.root.findByProps({'aria-label':'专注目标'}).props.onChange({target:{value:'练琴'}}))
    widget('start')
    expect(publish.mock.lastCall[0].title).toBe('练琴')
    widget('stop')
    widget('start')
    expect(publish.mock.lastCall[0].title).toBe('专注学习')
  })
  it('存储失败时草稿不会因切换而消失，重试后可恢复',()=>{
    const {widget,publish}=mount({...freshStudy(),phase:'focus',task,pinned:true})
    const field=label=>ui.root.findByProps({'aria-label':label})
    const click=label=>act(()=>field(label).props.onClick())
    click('记录断点')
    const save=localStorage.setItem
    localStorage.setItem=(key,val)=>{if(key!==STUDY_KEY)throw Error('full');save(key,val)}
    act(()=>field('便签内容').props.onChange({target:{value:'新草稿'}}))
    widget('resume')
    widget('stop')
    act(()=>ui.root.findByType('select').props.onChange({target:{value:task.id}}))
    click('记录断点')
    expect(field('便签内容').props.value).toBe('新草稿')
    expect(ui.root.findByProps({role:'alert'}).children.join('')).toContain('保存失败')
    localStorage.setItem=save
    act(()=>ui.root.findByProps({role:'alert'}).findByType('button').props.onClick())
    expect(ui.root.findAllByProps({role:'alert'})).toHaveLength(0)
    widget('start')
    expect(JSON.stringify(publish.mock.calls)).not.toContain('新草稿')
  })
  it.each(['classic','flow','block'])('旧开关在 %s 下不再把便签投送到悬浮钟',mode=>{
    const {widget,publish}=mount({...freshStudy(),mode})
    const key='day-planner-study-notes-v1:'+JSON.stringify([task.date,task.id])
    const original=JSON.stringify({next:'个人笔记',reward:'个人奖励',pinHint:'yes'})
    localStorage.setItem(key,original)
    act(()=>ui.root.findByType('select').props.onChange({target:{value:task.id}}))
    widget('start')
    widget('pause')
    widget('resume')
    expect(JSON.stringify(ui.toJSON())).not.toContain('个人笔记')
    expect(JSON.stringify(publish.mock.calls)).not.toContain('个人')
    expect(publish.mock.lastCall[0].title).toBe('专注学习')
    expect(localStorage.getItem(key)).toBe(original)
  })
  it('损坏的断点不覆盖，仍能开工',()=>{
    const {widget,publish}=mount()
    const id='day-planner-study-notes-v1:'+JSON.stringify([task.date,task.id])
    localStorage.setItem(id,'{')
    act(()=>ui.root.findByType('select').props.onChange({target:{value:task.id}}))
    expect(ui.root.findByProps({role:'alert'}).children.join('')).toContain('保留原稿')
    widget('start')
    expect(publish.mock.lastCall[0].running).toBe(true)
    expect(localStorage.getItem(id)).toBe('{')
  })
  it('跨午夜继续同一段自由专注时不换笔记',()=>{
    const {widget}=mount({...freshStudy(),mode:'block'})
    vi.setSystemTime(new Date(2027,0,2,23,59,58))
    widget('start')
    act(()=>ui.root.findByProps({'aria-label':'记录断点'}).props.onClick())
    act(()=>ui.root.findByProps({'aria-label':'便签内容'}).props.onChange({target:{value:'补第三步'}}))
    act(()=>vi.advanceTimersByTime(2100))
    expect(ui.root.findByProps({'aria-label':'便签内容'}).props.value).toBe('补第三步')
  })
  it('恰在零点结算的第 4 轮按获得的长休显示满杯',()=>{
    const day={date:'2027-01-01',focusMs:3*MINUTE,restMs:0,rounds:3,deferredMs:0,tasks:[]}
    const {widget}=mount({...freshStudy(),phase:'focus',days:{[day.date]:day},leftMs:1000})
    vi.setSystemTime(new Date(2027,0,1,23,59,59))
    widget('resume')
    act(()=>vi.advanceTimersByTime(1000))
    expect(ui.root.findByType('h2').children.join('')).toContain('番茄汁 +1 杯')
  })
  it('每个任务的断点独立，回来能看到便签内容，复述文字不进入时钟或远端学习汇总',()=>{
    const {widget,publish}=mount()
    const choose=id=>act(()=>ui.root.findByType('select').props.onChange({target:{value:id}}))
    const click=label=>act(()=>ui.root.findByProps({'aria-label':label}).props.onClick())
    const fill=(name,value)=>act(()=>ui.root.findByProps({'aria-label':name}).props.onChange({target:{value}}))
    click('分段学习')
    choose(task.id)
    click('记录断点')
    fill('便签内容','本地记录')
    expect(ui.root.findAllByProps({'aria-label':'合书回想'})).toHaveLength(0)
    fill('进度','独立写通式')
    choose('')
    expect(JSON.stringify(ui.toJSON())).not.toContain('本地记录')
    choose(task.id)
    expect(JSON.stringify(ui.toJSON())).not.toContain('本地记录')
    click('记录断点')
    expect(JSON.stringify(ui.toJSON())).toContain('本地记录')
    widget('start')
    act(()=>vi.advanceTimersByTime(2000))
    widget('pause')
    expect(JSON.stringify(publish.mock.lastCall)).not.toContain('本地记录')
    expect(JSON.stringify(readStudyDay())).not.toContain('独立写通式')
    expect(localStorage.getItem(STUDY_KEY)).not.toContain('本地记录')
  })
  it('用按钮切换计划时长，并从悬浮钟收尾心流',()=>{
    const {widget,publish}=mount()
    const click=label=>act(()=>ui.root.findByProps({'aria-label':label}).props.onClick())
    click('专注 45 分钟')
    expect(publish.mock.lastCall[0].time).toBe('45:00')
    click('心流正计时')
    widget('start')
    act(()=>vi.advanceTimersByTime(60000))
    widget('finish')
    expect(publish.mock.lastCall[0]).toMatchObject({time:'01:00',phase:'choice',mode:'flow',bank:'00:12'})
  })
  it('到点发一次提示，暂停、重绘、休息延后不重响。静音同时保留动效',()=>{
    const start=vi.fn()
    const freq={setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()}
    const gain={...freq}
    const {bus,widget}=mount({...freshStudy(),phase:'focus',leftMs:1000,task})
    bus.AudioContext=class {
      state='running';currentTime=0
      createGain(){return {gain,connect(){}}}
      createOscillator(){return {frequency:freq,start,stop(){},connect(){}}}
    }
    widget('resume')
    act(()=>vi.advanceTimersByTime(1000))
    const pulses=start.mock.calls.length
    expect(pulses).toBeGreaterThan(0)
    expect(ui.root.findAllByProps({'data-study-cue':'choice'})).toHaveLength(1)
    act(()=>vi.advanceTimersByTime(2500))
    expect(start).toHaveBeenCalledTimes(pulses)
    act(()=>ui.root.findByProps({'aria-label':'关闭清音'}).props.onClick())
    widget('rest')
    act(()=>vi.advanceTimersByTime(300000))
    expect(start).toHaveBeenCalledTimes(pulses)
    expect(ui.root.findAllByProps({'data-study-cue':'ready'})).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem(STUDY_KEY)).sound).toBe(false)
  })
  it('默认 25 分钟，仅显示未完成选项，任务内容按文本渲染', () => {
    const html = renderToStaticMarkup(<StudyPanel tasks={[task,{id:'2',title:'已完成的任务',completed:true}]}/>);
    expect(html).toContain('25:00');
    expect(html).toContain('课程 &lt;模拟&gt;');
    expect(html).not.toContain('已完成的任务');
  });
  it('离开首页依然能从任务开工，暂停和恢复与悬浮窗同步', () => {
    const {bus,publish,widget,done} = mount(undefined,true);
    act(()=>bus.dispatchEvent(new CustomEvent('study:start',{detail:{task}})));
    expect(publish.mock.lastCall[0]).toMatchObject({phase:'focus',pinned:true,title:'专注学习'});
    act(()=>vi.advanceTimersByTime(3000)); widget('pause');
    expect(publish.mock.lastCall[0]).toMatchObject({time:'24:57',running:false});
    act(()=>vi.advanceTimersByTime(60000)); widget('resume');
    act(()=>vi.advanceTimersByTime(2000)); widget('stop');
    expect(readStudyDay().focusMs).toBe(5000);
    expect(done).not.toHaveBeenCalled();
  });
  it('番茄到点不自动勾选，只有主动点击才传回原任务', () => {
    const {done,widget,publish} = mount({...freshStudy(),phase:'focus',leftMs:1000,task});
    widget('resume');
    act(()=>vi.advanceTimersByTime(2000));
    expect(publish.mock.lastCall[0]).toMatchObject({phase:'choice',bank:'05:00'});
    expect(done).not.toHaveBeenCalled();
    const complete=ui.root.findAllByType('button').find(b=>b.props['aria-label']==='完成计划');
    act(()=>complete.props.onClick());
    expect(done).toHaveBeenCalledWith(task);
    widget('continue');
    expect(readStudyDay().deferredMs).toBe(5*MINUTE);
  });
  it.each([{date:'2027-01-04'},{title:'另一项'}])('同 ID 的任务改期、改名后不能沿用旧勾选 %o', diff => {
    mount({...freshStudy(),phase:'choice',leftMs:0,task:{...task,...diff}});
    expect(ui.root.findAllByType('button').some(b=>b.props['aria-label']==='完成计划')).toBe(false);
  });
});
