import { describe, expect, it } from 'vitest';
import {
  DAILY_PRIORITIES, DEFAULT_DAILY_PRIORITY, createDailyPlanTask, dailyPlanProgress,
  dailyPriorityMeta, dailyPriorityValue, groupDailyTasks, isDailyPlanTask,
  nextDailyPriority, tasksForDailyPlanDate,
} from './dailyTaskPlan.js';

describe('每日任务 = 计划：统一数据模型', () => {
  it('优先级严格为高/中/低三档，存储仍用现有数值 3/2/1', () => {
    expect(DAILY_PRIORITIES.map((p) => [p.value, p.key, p.label])).toEqual([[3, 'high', '高'], [2, 'medium', '中'], [1, 'low', '低']]);
    expect(DEFAULT_DAILY_PRIORITY).toBe(2);
    expect(dailyPriorityValue(3)).toBe(3);
    expect(dailyPriorityValue('low')).toBe(1);
    expect(dailyPriorityValue('3')).toBe(3);
    expect(dailyPriorityValue(0)).toBeNull();
    expect(dailyPriorityValue(4)).toBeNull();
    expect(dailyPriorityValue('urgent')).toBeNull();
    expect(dailyPriorityValue(undefined, 2)).toBe(2);
    expect(dailyPriorityMeta('high').taskColor).toBe('bg-rose-500');
  });

  it('三档优先级标识是红／黄／绿的小圆点，不改变任务原有的存储颜色', () => {
    expect(DAILY_PRIORITIES.map((p) => [p.key, p.dotClass])).toEqual([
      ['high', 'bg-red-500'], ['medium', 'bg-yellow-400'], ['low', 'bg-emerald-500'],
    ]);
    expect(DAILY_PRIORITIES.map((p) => p.taskColor)).toEqual(['bg-rose-500', 'bg-amber-500', 'bg-emerald-500']);
  });

  it('标签点击按高→中→低→高循环，未知值回到默认中档后再循环', () => {
    expect(nextDailyPriority(3)).toBe(2);
    expect(nextDailyPriority(2)).toBe(1);
    expect(nextDailyPriority(1)).toBe(3);
    expect(nextDailyPriority('high')).toBe(2);
    expect(nextDailyPriority(99)).toBe(1);
  });

  it('创建成功的任务归属所选日期，是全天且没有开始/结束时间，默认未完成、中优先级', () => {
    const before = new Date('2026-12-21T10:00:00Z');
    const task = createDailyPlanTask({ title: '  复习   线性代数  ', date: '2026-12-22', id: 'plan-1', now: before });
    expect(task).toMatchObject({
      id: 'plan-1', title: '复习 线性代数', date: '2026-12-22', priority: 2, completed: false,
      isAllDay: true, startTime: null, duration: 0, color: 'bg-amber-500', notes: '', subtasks: [],
    });
    expect(task).not.toHaveProperty('endTime');
    expect(task).not.toHaveProperty('planId');
    expect(typeof task.createdAt).toBe('string');
    expect(isDailyPlanTask(task)).toBe(true);
    expect(before.toISOString()).toBe('2026-12-21T10:00:00.000Z');
  });

  it('三档优先级都能创建，并写入与分类一致的颜色', () => {
    expect(createDailyPlanTask({ title: '交实验报告', date: '2026-12-21', priority: 3 }).color).toBe('bg-rose-500');
    expect(createDailyPlanTask({ title: '背单词', date: '2026-12-21', priority: 1 }).priority).toBe(1);
    expect(createDailyPlanTask({ title: '取快递', date: '2026-12-21', priority: 'medium' }).priority).toBe(2);
    const a = createDailyPlanTask({ title: '一件事', date: '2026-12-21' });
    const b = createDailyPlanTask({ title: '另一件', date: '2026-12-21' });
    expect(a.id).toBeTruthy();
    expect(b.id).toBeTruthy();
    expect(a.id).not.toBe(b.id);
  });

  it('同一秒内连续录入按真实毫秒先后排列，不因 id 随机而跳序；整秒仍保留通用格式', () => {
    const first = createDailyPlanTask({ title: '先写', date: '2026-12-22', id: 'z-first', priority: 3, now: new Date(2026, 11, 21, 10, 0, 0, 123) });
    const second = createDailyPlanTask({ title: '后写', date: '2026-12-22', id: 'a-second', priority: 3, now: new Date(2026, 11, 21, 10, 0, 0, 456) });
    const later = createDailyPlanTask({ title: '下一秒', date: '2026-12-22', id: 'b-third', priority: 3, now: new Date(2026, 11, 21, 10, 0, 1, 0) });
    expect(first.createdAt).toMatch(/\.123[+-]\d{2}:\d{2}$/);
    expect(second.createdAt).toMatch(/\.456[+-]\d{2}:\d{2}$/);
    expect(later.createdAt).toMatch(/:01[+-]\d{2}:\d{2}$/);
    expect(Date.parse(second.createdAt) - Date.parse(first.createdAt)).toBe(333);
    expect(groupDailyTasks([second, later, first])[0].tasks.map((task) => task.id)).toEqual(['z-first', 'a-second', 'b-third']);
  });

  it('名称、日期或分类不合法时不创建，防止空任务或错日任务写入', () => {
    expect(createDailyPlanTask({ title: '   ', date: '2026-12-22' })).toBeNull();
    expect(createDailyPlanTask({ title: '缺日期' })).toBeNull();
    expect(createDailyPlanTask({ title: '坏日期', date: '2026-02-30' })).toBeNull();
    expect(createDailyPlanTask({ title: '无分类', date: '2026-12-22', priority: 0 })).toBeNull();
    expect(createDailyPlanTask({ title: '未知分类', date: '2026-12-22', priority: 'urgent' })).toBeNull();
    expect(createDailyPlanTask({ title: 123, date: '2026-12-22' })).toBeNull();
    expect(createDailyPlanTask()).toBeNull();
  });

  it('旧定时任务、收件箱任务、已完成标记和畸形数据不会被误当成每日计划', () => {
    expect(isDailyPlanTask(null)).toBe(false);
    expect(isDailyPlanTask({ id: 'timed', title: '普通定时', date: '2026-12-22', startTime: '09:00', isAllDay: false, priority: 3 })).toBe(false);
    expect(isDailyPlanTask({ id: 'inbox', title: '收件箱', priority: 3 })).toBe(false);
    expect(isDailyPlanTask({ id: 'none', title: '无优先级', date: '2026-12-22', isAllDay: true })).toBe(false);
    expect(isDailyPlanTask({ id: 'bad', title: '坏分类', date: '2026-12-22', isAllDay: true, priority: 9 })).toBe(false);
  });
});

describe('按日期归属、按优先级分组与完成进度', () => {
  const mk = (id, date, priority, createdAt, completed = false) => ({ id, title: id, date, priority, createdAt, completed, isAllDay: true, startTime: null, duration: 0 });
  const list = [
    mk('m-late', '2026-12-22', 2, '2026-12-21T10:00:03.000Z'),
    mk('low', '2026-12-22', 1, '2026-12-21T10:00:00.000Z'),
    mk('high-done', '2026-12-22', 3, '2026-12-21T10:00:02.000Z', true),
    mk('high', '2026-12-22', 3, '2026-12-21T10:00:01.000Z'),
    mk('m-early', '2026-12-22', 2, '2026-12-21T10:00:00.000Z'),
    mk('tomorrow', '2026-12-23', 3, '2026-12-21T09:00:00.000Z'),
    { ...mk('other-day-same-title', '2026-12-22', 2, '2026-12-21T08:00:00.000Z'), isAllDay: false },
  ];

  it('切换日期只取该日期的任务；昨天的同名任务不会出现在今天，明日任务也不会混入', () => {
    const chosen = tasksForDailyPlanDate(list, '2026-12-22');
    expect(chosen.map((t) => t.id)).toEqual(['m-late', 'low', 'high-done', 'high', 'm-early']);
    expect(tasksForDailyPlanDate(list, '2026-12-23').map((t) => t.id)).toEqual(['tomorrow']);
    expect(tasksForDailyPlanDate(list, '2026-12-24')).toEqual([]);
    expect(tasksForDailyPlanDate(list, '2026-12-22').every((t) => t.date === '2026-12-22')).toBe(true);
    expect(tasksForDailyPlanDate(list, 'not-a-date')).toEqual([]);
    expect(tasksForDailyPlanDate(null, '2026-12-22')).toEqual([]);
  });

  it('同步显示高、中、低分类，组内按创建时间稳定排序；勾选完成不改变所在分类和位置', () => {
    const chosen = tasksForDailyPlanDate(list, '2026-12-22');
    const groups = groupDailyTasks(chosen);
    expect(groups.map((g) => g.key)).toEqual(['high', 'medium', 'low']);
    expect(groups.map((g) => g.label)).toEqual(['高', '中', '低']);
    expect(groups[0].tasks.map((t) => t.id)).toEqual(['high', 'high-done']);
    expect(groups[1].tasks.map((t) => t.id)).toEqual(['m-early', 'm-late']);
    expect(groups[2].tasks.map((t) => t.id)).toEqual(['low']);
    const toggled = chosen.map((t) => t.id === 'high' ? { ...t, completed: true } : t);
    expect(groupDailyTasks(toggled).map((g) => g.tasks.map((t) => t.id))).toEqual(groups.map((g) => g.tasks.map((t) => t.id)));
    expect(groupDailyTasks(toggled)[0].tasks.every((t) => t.completed)).toBe(true);
  });

  it('groupDailyTasks 默认只返回非空分类，includeEmpty 时三档齐全', () => {
    expect(groupDailyTasks([])).toEqual([]);
    expect(groupDailyTasks(null)).toEqual([]);
    const onlyLow = groupDailyTasks([list[1]]);
    expect(onlyLow.map((g) => g.key)).toEqual(['low']);
    expect(groupDailyTasks([list[1]], { includeEmpty: true }).map((g) => [g.key, g.tasks.length])).toEqual([['high', 0], ['medium', 0], ['low', 1]]);
  });

  it('存储或导入遗留的字符串／别名优先级仍按同一档入组，不会因原始类型不同而丢组或崩溃', () => {
    const aliases = [
      { ...mk('string-high', '2026-12-22', '3', '2026-12-21T10:00:00.000Z') },
      { ...mk('alias-high', '2026-12-22', 'high', '2026-12-21T10:00:01.000Z') },
      { ...mk('string-medium', '2026-12-22', '2', '2026-12-21T10:00:02.000Z') },
      { ...mk('alias-low', '2026-12-22', 'low', '2026-12-21T10:00:03.000Z') },
      { ...mk('string-low', '2026-12-22', '1', '2026-12-21T10:00:04.000Z') },
      { ...mk('bad', '2026-12-22', 'urgent', '2026-12-21T10:00:05.000Z') },
    ];
    const groups = groupDailyTasks(aliases);
    expect(groups.map((group) => group.key)).toEqual(['high', 'medium', 'low']);
    expect(groups.map((group) => group.tasks.map((task) => task.id))).toEqual([
      ['string-high', 'alias-high'], ['string-medium'], ['alias-low', 'string-low'],
    ]);
    expect(dailyPlanProgress(tasksForDailyPlanDate(aliases, '2026-12-22'))).toEqual({ total: 5, completed: 0, allDone: false });
  });

  it('进度只看每日任务：未完成 → 部分完成 → 全部完成；空清单不算完成一天', () => {
    const chosen = tasksForDailyPlanDate(list, '2026-12-22');
    expect(dailyPlanProgress(chosen)).toEqual({ total: 5, completed: 1, allDone: false });
    expect(dailyPlanProgress(chosen.map((t) => ({ ...t, completed: true })))).toEqual({ total: 5, completed: 5, allDone: true });
    expect(dailyPlanProgress([])).toEqual({ total: 0, completed: 0, allDone: false });
    expect(dailyPlanProgress([list[1], list[6]])).toEqual({ total: 1, completed: 0, allDone: false });
  });
});
