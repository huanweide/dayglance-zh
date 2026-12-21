import { describe, expect, it, vi } from 'vitest';
import useTaskActions from './useTaskActions.js';

// 与现有 useTaskActions 单测相同：这个 hook 是不含 React state 的工厂，可以直接注入状态。
function build(options = {}) {
  let state = options.tasks || [{ id: 'legacy-timed', title: '旧定时任务', date: '2026-12-22', startTime: '09:00', duration: 30, isAllDay: false, completed: false }];
  const setTasks = vi.fn((input) => { state = typeof input === 'function' ? input(state) : input; });
  const setUnscheduledTasks = vi.fn();
  const pushUndo = vi.fn();
  const playUISound = vi.fn();
  // 这里的 useTaskActions 是纯工厂（无内置 React state）；测试手工模拟 setState 后重新调用。
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const actions = useTaskActions({ ...options, tasks: state, setTasks, setUnscheduledTasks, pushUndo, playUISound });
  return { actions, setTasks, setUnscheduledTasks, pushUndo, playUISound, read: () => state };
}

describe('日历格/Today 的统一写入动作', () => {
  it('内联创建直接写入同一份 tasks：所选日期、高优先级、无起止时间、未完成，并支持撤销和反馈', () => {
    const b = build();
    const created = b.actions.addDailyTask({ title: '  复习线性代数  ', date: '2026-12-22', priority: 3 });
    expect(created).toMatchObject({ title: '复习线性代数', date: '2026-12-22', priority: 3, completed: false, isAllDay: true, startTime: null, duration: 0, color: 'bg-rose-500' });
    expect(created).not.toHaveProperty('endTime');
    expect(b.read()).toHaveLength(2);
    expect(b.read()[0]).toMatchObject({ id: 'legacy-timed', title: '旧定时任务' });
    expect(b.read()[1]).toEqual(created);
    expect(b.pushUndo).toHaveBeenCalledWith({ key: 'added', title: '复习线性代数' });
    expect(b.playUISound).toHaveBeenCalledWith('pop');
    expect(b.setUnscheduledTasks).not.toHaveBeenCalled();
  });

  it('空名称、非法日期、非法优先级均不写入、不提示成功、不入撤销栈', () => {
    const b = build();
    for (const input of [{ title: '   ', date: '2026-12-22', priority: 3 }, { title: '错日期', date: '2026-02-30', priority: 2 }, { title: '错分类', date: '2026-12-22', priority: 9 }]) {
      expect(b.actions.addDailyTask(input)).toBeNull();
    }
    expect(b.read()).toHaveLength(1);
    expect(b.setTasks).not.toHaveBeenCalled();
    expect(b.pushUndo).not.toHaveBeenCalled();
    expect(b.playUISound).not.toHaveBeenCalled();
  });

  it('连续添加不同日期/默认中档和低档，互不覆盖、各自只归属一个日期', () => {
    const b = build({ tasks: [] });
    const a = b.actions.addDailyTask({ title: '背单词', date: '2026-12-21', priority: 1 });
    const m = b.actions.addDailyTask({ title: '读书半小时', date: '2026-12-22' });
    expect(a.priority).toBe(1);
    expect(m.priority).toBe(2);
    expect(b.read().map((t) => [t.title, t.date, t.priority])).toEqual([['背单词', '2026-12-21', 1], ['读书半小时', '2026-12-22', 2]]);
  });

  it('切换优先级只改同一任务的 priority/color，保留标题、日期、完成态、其他任务及收件箱', () => {
    const first = build();
    const created = first.actions.addDailyTask({ title: '交实验报告', date: '2026-12-22', priority: 3 });
    // 模拟 React 在 setTasks 后用新 tasks 重新调用 hook；闭包不能继续读上一次渲染的快照。
    const b = build({ tasks: first.read() });
    expect(b.actions.updateDailyTaskPriority(created.id, 1)).toBe(true);
    expect(b.read()[1]).toMatchObject({ id: created.id, title: '交实验报告', date: '2026-12-22', priority: 1, color: 'bg-emerald-500', completed: false });
    expect(b.read()[0]).toMatchObject({ id: 'legacy-timed', title: '旧定时任务', startTime: '09:00' });
    expect(b.pushUndo).toHaveBeenCalledWith({ key: 'priority', taskId: created.id });
    expect(b.playUISound).toHaveBeenCalledWith('click');
    expect(b.setUnscheduledTasks).not.toHaveBeenCalled();
    const again = build({ tasks: b.read() });
    expect(again.actions.updateDailyTaskPriority(created.id, 2)).toBe(true);
    expect(again.read()[1]).toMatchObject({ priority: 2, color: 'bg-amber-500' });
  });

  it('不存在的 id、相同分类、非法值或旧定时任务不会被优先级操作误改', () => {
    const b = build({ tasks: [{ ...build().read()[0], priority: 3 }, { id: 'new', title: '新计划', date: '2026-12-22', isAllDay: true, priority: 3, completed: false }] });
    expect(b.actions.updateDailyTaskPriority('missing', 1)).toBe(false);
    expect(b.actions.updateDailyTaskPriority('new', 3)).toBe(false);
    expect(b.actions.updateDailyTaskPriority('new', 0)).toBe(false);
    expect(b.actions.updateDailyTaskPriority('legacy-timed', 1)).toBe(false);
    expect(b.setTasks).not.toHaveBeenCalled();
    expect(b.pushUndo).not.toHaveBeenCalled();
    expect(b.playUISound).not.toHaveBeenCalled();
    expect(b.read()[0].priority).toBe(3);
  });
});
