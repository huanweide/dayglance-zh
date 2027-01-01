import { describe, expect, it } from 'vitest';
import { collectStudyAlerts, studyDay, safeSettings } from './schedule.js';

const today = '2027-01-01';
const plan = { id: 1, title: '读报告', isAllDay: true, date: today, priority: 3 };
const timed = { id: '2', title: '交作业', date: today, startTime: '09:00', duration: 60 };
const inbox = { id: '3', title: '还书', deadline: today };
const tasks = [plan, timed, { ...plan, title: '旧稿', id: 9, completed: true }];
const read = (clock, data={}) => collectStudyAlerts({ tasks, unscheduledTasks:[inbox], now: new Date(today + 'T' + clock), ...data });
const types = a => a.map(x => x.kind);

describe('学习提醒时段和去重', () => {
  it('08:00 汇总今天的未完成事项，醒来只补一次，下午不补早报', () => {
    expect(read('07:59')).toHaveLength(0);
    const [am] = read('08:00');
    expect(am.kind).toBe('morning');
    expect(am.body).toContain('读报告');
    expect(am.body).toContain('09:00–10:00');
    expect(am.body).toContain('还书');
    expect(am.body).not.toContain('旧稿');
    expect(types(read('09:40'))).toEqual(['morning']);
    expect(read('09:40',{seen:new Set(am.keys)})).toHaveLength(0);
    expect(types(read('13:00'))).not.toContain('morning');
  });
});

describe('真实计划、到期与复盘', () => {
  it('晚报只列未完成，完成统计与学习成果分别记录', () => {
    expect(types(read('18:59'))).not.toContain('evening');
    const [review] = read('19:00', {focusMs: 1500000, rounds: 1});
    expect(review.title).toContain('待办 3 项');
    expect(review.body).toContain('完成 1/4 · 25 分钟 · 1 颗番茄');
    expect(review.body).toContain('交作业');
    expect(review.body).not.toContain('旧稿');
    const checked = tasks.map(task => ({ ...task, completed: true }));
    const ok = read('19:02', { tasks: checked, unscheduledTasks: [] });
    expect(types(ok)).toEqual(['evening']);
    expect(ok[0].body).toContain('完成 3/3');
  });
  it('同一截止点同一类只报一次，改期后重新计算', () => {
    const soon = read('09:45').find(n => n.kind === 'soon');
    expect(soon.body).toBe('09:00–10:00 交作业');
    const seen = new Set(soon.keys);
    expect(types(read('09:59', { seen }))).not.toContain('soon');
    expect(types(read('10:00', { seen }))).toContain('overdue');
    const rescheduled = { ...timed, duration: 70 };
    expect(types(read('10:00', { tasks: [rescheduled], seen }))).toContain('soon');
    expect(types(read('10:00', { tasks: [{ ...timed, completed:true }], seen }))).not.toContain('overdue');
  });
  it('全天临期在22:00，不在凌晨催促，跨日定时任务独立提醒', () => {
    expect(types(read('21:59', { tasks:[plan] }))).not.toContain('soon');
    expect(read('22:00', { tasks:[plan] }).find(n => n.kind === 'soon').keys).toHaveLength(2);
    const yesterday = '2026-12-31';
    const spanning = { ...timed, date:yesterday, startTime:'23:50', duration:20 };
    const data = { tasks:[spanning, { ...plan, date:yesterday }] };
    expect(types(read('00:02', data))).toEqual(['soon']);
    expect(read('00:10',data)[0].body).toBe('23:50–次日 00:10 交作业');
    expect(read('08:00',data).find(n => n.kind === 'overdue').keys).toHaveLength(2);
  });
  it('回顾沿用可见性与重复实例，排除样例、外部事件、归档和其他用户任务', () => {
    const stored = [plan, { ...timed, imported:true }, { ...timed, id:5, archived:true },
      { ...timed, id:6, isExample:true }, { ...timed, id:7, assignedTo:'other' }];
    const expanded = { ...timed, id:'recurring-x' };
    const { list } = studyDay({
      now:new Date(today+'T10:00'), tasks:stored,
      getTasksForDate: () => [...stored, expanded], isVisibleForUser:task => !task.assignedTo,
      unscheduledTasks:[{...plan, deadline:today}, inbox],
    });
    expect(list.map(row => row.key)).toEqual(['recurring-x','1','3']);
    expect(list.filter(row => row.editable).map(row => row.key)).toEqual(['1']);
  });
  it('私人模式隐藏任务标题，关闭后不再触发，损坏配置无越权', () => {
    expect(read('22:03',{settings:{enabled:false}})).toEqual([]);
    for (const a of read('22:00',{settings:{private:true}})) {
      expect(a.body).not.toMatch(/读报告|交作业|旧稿|还书/);
    }
    expect(safeSettings({enabled:false, extra:'x'})).not.toHaveProperty('extra');
  });
});
