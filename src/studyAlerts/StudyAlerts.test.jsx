import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { StudyAlertsPanel } from './StudyAlerts.jsx';
import { recentNotices } from './dispatch.js';
import { safeSettings } from './schedule.js';

const now = new Date('2027-01-01T19:00');
const alerts = {
  now,
  input:{ tasks:[
    {id:1,title:'自习',date:'2027-01-01',isAllDay:true},
    {id:2,title:'完成的计划',date:'2027-01-01',completed:true},
    {id:3,title:'昨晚的实验',date:'2026-12-31',startTime:'21:00',duration:60},
  ] },
  settings:safeSettings(),
  status:{supported:true,settingsAvailable:true},
  background:{supported:true,keepRunningSupported:true,keepRunning:true},
};
describe('复盘面板', () => {
  it('只允许勾选未完成的本地任务，同一页可处理昨天逾期事项', () => {
    const html = renderToStaticMarkup(<StudyAlertsPanel alerts={alerts} onComplete={vi.fn()} />);
    expect(html).toContain('完成自习');
    expect(html).not.toContain('完成完成的计划');
    expect(html).toContain('昨晚的实验');
    expect(html).toContain('近期提醒');
    expect(html).not.toContain('复盘笔记');
    expect(html).toContain('开机启动');
    expect(html).toContain('08:00');
    expect(html).toContain('19:00');
  });
  it('同批回执合并计数，排除未知状态、无关字段和过期数据', () => {
    const at = now.getTime();
    const value = { kind:'soon', status:'sent', at, text:'私密' };
    expect(recentNotices({a:value,b:value,c:{...value,kind:'unknown'},d:{...value,at:0},e:{...value,status:'?' }},at)).toEqual([
      {kind:'soon',status:'sent',count:2,at},
    ]);
  });
  it('非桌面不显示虚假的系统权限', () => {
    const html = renderToStaticMarkup(<StudyAlertsPanel alerts={{...alerts,status:null,background:null}}/>);
    expect(html).not.toContain('系统设置');
    expect(html).not.toContain('开机启动');
  });
});
