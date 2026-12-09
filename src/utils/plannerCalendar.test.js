import { describe, expect, it } from 'vitest';
import {
  clipRangeToWeek,
  filterTasksByProject,
  goalBarItems,
  goalProgress,
  isValidDateStr,
  layoutWeekProjectBars,
  monthSummary,
  projectDateRange,
  projectsIntersectingMonth,
  weeksFromMonthCells,
} from './plannerCalendar.js';

const week = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'];
const project = (id, startDate, targetDate, extra = {}) => ({
  id,
  title: id,
  startDate,
  targetDate,
  status: 'active',
  color: 'bg-blue-500',
  ...extra,
});

describe('日期区间校验', () => {
  it('只接受真实日历日期', () => {
    expect(isValidDateStr('2026-12-08')).toBe(true);
    expect(isValidDateStr('2026-02-28')).toBe(true);
    expect(isValidDateStr('2026-02-29')).toBe(false);
    expect(isValidDateStr('2026-13-01')).toBe(false);
    expect(isValidDateStr('2026-1-1')).toBe(false);
    expect(isValidDateStr('')).toBe(false);
  });

  it('起止倒置或缺一端都不生成长期条', () => {
    expect(projectDateRange(project('a', '2026-12-10', '2026-12-01'))).toBeNull();
    expect(projectDateRange({ id: 'b', targetDate: '2026-12-10' })).toBeNull();
    expect(projectDateRange({ id: 'c', startDate: '2026-12-01' })).toBeNull();
    expect(projectDateRange(project('d', '2026-12-01', '2026-12-10'))).toEqual({ start: '2026-12-01', end: '2026-12-10' });
  });
});

describe('跨周裁剪', () => {
  it('周中开始、周中结束时计算连续列', () => {
    expect(clipRangeToWeek({ start: '2026-12-08', end: '2026-12-10' }, week)).toMatchObject({
      startIndex: 2, endIndex: 4, span: 3, clippedStart: false, clippedEnd: false,
    });
  });

  it('跨月跨周时两端都裁剪到本周', () => {
    expect(clipRangeToWeek({ start: '2026-11-20', end: '2027-01-05' }, week)).toMatchObject({
      startIndex: 0, endIndex: 6, span: 7, clippedStart: true, clippedEnd: true,
    });
  });

  it('不相交的周不产生横条', () => {
    expect(clipRangeToWeek({ start: '2026-12-13', end: '2026-12-20' }, week)).toBeNull();
  });

  it('扁平月格能切成完整周', () => {
    const cells = Array.from({ length: 35 }, (_, i) => ({ dateStr: `d${i}` }));
    expect(weeksFromMonthCells(cells)).toHaveLength(5);
    expect(weeksFromMonthCells(cells)[0].dates).toEqual(['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6']);
    expect(weeksFromMonthCells([{ dateStr: 'bad' }])).toEqual([]);
  });
});

describe('并行项目轨道', () => {
  it('不相交项目共用轨道，相交项目自动分轨', () => {
    const projects = [
      project('a', '2026-12-01', '2026-12-07'),
      project('b', '2026-12-08', '2026-12-12'),
      project('c', '2026-12-07', '2026-12-10'),
    ];
    const { bars, laneCount } = layoutWeekProjectBars(projects, week);
    const byId = Object.fromEntries(bars.map((bar) => [bar.id, bar]));
    expect(byId.a.lane).toBe(0);
    // a 与 b 首尾不相交，可以共用一行；c 在 7 日与 a 相交，必须另起一行。
    expect(byId.b.lane).toBe(0);
    expect(byId.c.lane).toBe(1);
    expect(laneCount).toBe(2);
  });

  it('超过轨道上限的项目计入 hidden，不覆盖已有横条', () => {
    const projects = ['a', 'b', 'c', 'd'].map((id) => project(id, '2026-12-07', '2026-12-11'));
    const result = layoutWeekProjectBars(projects, week, { maxLanes: 3 });
    expect(result.bars).toHaveLength(3);
    expect(result.hidden).toBe(1);
  });

  it('进度来自项目每日任务，无任务为 null 而不是 100%', () => {
    const projects = [project('a', '2026-12-01', '2026-12-20')];
    const empty = layoutWeekProjectBars(projects, week);
    expect(empty.bars[0].progress).toBeNull();
    const tasks = [
      { id: 't1', projectId: 'a', completed: true, duration: 30 },
      { id: 't2', projectId: 'a', completed: false, duration: 30 },
    ];
    const withTasks = layoutWeekProjectBars(projects, week, { tasks });
    expect(withTasks.bars[0].progress).toBe(0.5);
  });

  it('归档项目不进入日历', () => {
    const archived = project('a', '2026-12-01', '2026-12-20', { status: 'archived' });
    expect(layoutWeekProjectBars([archived], week).bars).toHaveLength(0);
  });

  it('旧项目缺开始日期或日期损坏时安全跳过，不影响其他计划', () => {
    const legacy = { id: 'legacy', title: '旧项目', targetDate: '2026-12-10' };
    const broken = project('broken', 'not-a-date', '2026-12-20');
    const valid = project('valid', '2026-12-08', '2026-12-10');
    const result = layoutWeekProjectBars([legacy, broken, valid], week);
    expect(result.bars.map((bar) => bar.id)).toEqual(['valid']);
  });
});

describe('年视图项目筛选', () => {
  it('包含跨月项目，排除无日期和不相交项目', () => {
    const projects = [
      project('inside', '2026-11-20', '2026-12-05'),
      project('outside', '2027-01-01', '2027-01-10'),
      { id: 'none' },
    ];
    expect(projectsIntersectingMonth(projects, 2026, 12).map((p) => p.id)).toEqual(['inside']);
  });
});

describe('目标(goals)接入长期条', () => {
  const goal = (id, startDate, targetDate, extra = {}) => ({
    id, title: `目标${id}`, startDate, targetDate, status: 'active', color: 'bg-amber-500', ...extra,
  });

  it('goalBarItems 过滤归档目标并打上 kind:goal', () => {
    const items = goalBarItems([
      goal('g1', '2026-12-01', '2026-12-20'),
      goal('g2', '2026-12-01', '2026-12-20', { status: 'archived' }),
      { id: 'g3' },
    ]);
    // 只过滤归档；无日期目标保留（下游 projectDateRange 过滤，父目标颜色继承还要用它）。
    expect(items).toHaveLength(2);
    expect(items.map((g) => g.id)).toEqual(['g1', 'g3']);
    expect(items.every((g) => g.kind === 'goal')).toBe(true);
  });

  it('目标与项目共用轨道：相交时自动分轨，目标条带 kind 与自身颜色', () => {
    const items = [
      { ...project('p1', '2026-12-07', '2026-12-12'), kind: 'project' },
      { ...goal('g1', '2026-12-08', '2026-12-11'), kind: 'goal' },
    ];
    const { bars, laneCount } = layoutWeekProjectBars(items, week, {
      progressFor: (item) => (item.kind === 'goal' ? 0.4 : 0.5),
      colorFor: (item) => item.color || 'bg-blue-500',
    });
    expect(bars).toHaveLength(2);
    expect(laneCount).toBe(2);
    const g = bars.find((b) => b.kind === 'goal');
    expect(g.id).toBe('g1');
    expect(g.color).toBe('bg-amber-500');
    expect(g.progress).toBe(0.4);
  });

  it('goalProgress 按目标下子项目的任务加权算，无任务为 0（与 widget 同口径）', () => {
    const proj = project('p-g1', '2026-12-01', '2026-12-20', { goalId: 'g1' });
    const g = goal('g1', '2026-12-01', '2026-12-20');
    expect(goalProgress(g, [proj], [])).toBe(0);
    const tasks = [
      { id: 't1', projectId: 'p-g1', completed: true, duration: 30 },
      { id: 't2', projectId: 'p-g1', completed: false, duration: 30 },
    ];
    expect(goalProgress(g, [proj], tasks)).toBe(0.5);
  });

  it('projectsIntersectingMonth 同样接受目标（同款起止日期字段）', () => {
    expect(projectsIntersectingMonth([
      goal('g1', '2026-11-20', '2026-12-05'),
      goal('g2', '2027-01-01', '2027-01-10'),
    ], 2026, 12).map((g) => g.id)).toEqual(['g1']);
  });
});

describe('按月查看摘要与计划筛选', () => {
  const tasks = [
    { id: 'a1', date: '2026-12-08', projectId: 'a', completed: true },
    { id: 'a2', date: '2026-12-20', projectId: 'a', completed: false },
    { id: 'b1', date: '2026-12-10', projectId: 'b', completed: false },
    { id: 'x1', date: '2026-11-30', projectId: 'a', completed: true },
    { id: 'i1', date: null, projectId: null, completed: false },
  ];

  it('只统计当月任务，含完成率与涉及计划数', () => {
    expect(monthSummary(tasks, 2026, 12)).toEqual({
      total: 3, completed: 1, completionRate: 1 / 3, projectCount: 2,
    });
  });

  it('选中某个计划后只算它的当月任务', () => {
    expect(monthSummary(tasks, 2026, 12, 'a')).toEqual({
      total: 2, completed: 1, completionRate: 0.5, projectCount: 1,
    });
  });

  it('空月份不报假完成率', () => {
    expect(monthSummary(tasks, 2026, 9).completionRate).toBeNull();
  });

  it('按计划筛选任务，空值返回全部', () => {
    expect(filterTasksByProject(tasks, 'a').map((t) => t.id)).toEqual(['a1', 'a2', 'x1']);
    expect(filterTasksByProject(tasks, null)).toHaveLength(5);
  });
});
