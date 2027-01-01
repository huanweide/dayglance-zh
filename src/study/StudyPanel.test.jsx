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
  it('默认 25 分钟，仅显示未完成选项，任务内容按文本渲染', () => {
    const html = renderToStaticMarkup(<StudyPanel tasks={[task,{id:'2',title:'已完成的任务',completed:true}]}/>);
    expect(html).toContain('25:00');
    expect(html).toContain('课程 &lt;模拟&gt;');
    expect(html).not.toContain('已完成的任务');
  });
  it('离开首页依然能从任务开工，暂停和恢复与悬浮窗同步', () => {
    const {bus,publish,widget,done} = mount(undefined,true);
    act(()=>bus.dispatchEvent(new CustomEvent('study:start',{detail:{task}})));
    expect(publish.mock.lastCall[0]).toMatchObject({phase:'focus',pinned:true,title:task.title});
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
