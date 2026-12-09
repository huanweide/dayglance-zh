// 清晰日历的纯计算函数：日期区间、跨周裁剪、长期项目横条轨道。
// 这里不读取 localStorage，也不创建第二份任务数据，方便单独测试。

import { calculateGoalProgress, calculateProjectProgress } from '@glance-apps/agenda-core';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 只接受真实存在的 YYYY-MM-DD，避免 2026-02-31 被 Date 自动进位。 */
export function isValidDateStr(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, 12));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

/** 长期项目必须同时有合法起止日期；只有截止日期的旧项目仍按普通项目显示。 */
export function projectDateRange(project) {
  const start = project?.startDate;
  const end = project?.targetDate;
  if (!isValidDateStr(start) || !isValidDateStr(end) || start > end) return null;
  return { start, end };
}

/** 两个闭区间是否相交，日期均为 YYYY-MM-DD。 */
export function rangesIntersect(startA, endA, startB, endB) {
  return startA <= endB && endA >= startB;
}

/**
 * 把一个长期项目裁剪到某一周。
 * index 从 0 到 6，span 包含首尾两天；跨周时只返回本周实际可见的一段。
 */
export function clipRangeToWeek(range, weekDates) {
  if (!range || !Array.isArray(weekDates) || weekDates.length !== 7) return null;
  const weekStart = weekDates[0];
  const weekEnd = weekDates[6];
  if (!rangesIntersect(range.start, range.end, weekStart, weekEnd)) return null;
  const visibleStart = range.start < weekStart ? weekStart : range.start;
  const visibleEnd = range.end > weekEnd ? weekEnd : range.end;
  const startIndex = weekDates.indexOf(visibleStart);
  const endIndex = weekDates.indexOf(visibleEnd);
  if (startIndex < 0 || endIndex < 0 || endIndex < startIndex) return null;
  return {
    startIndex,
    endIndex,
    span: endIndex - startIndex + 1,
    clippedStart: range.start < weekStart,
    clippedEnd: range.end > weekEnd,
  };
}

/**
 * 给同一周的长期项目分配横条轨道。
 * 相交的项目各占一行，不相交的项目可以共用一行；最多展示 maxLanes 条轨道。
 */
export function layoutWeekProjectBars(projects, weekDates, options = {}) {
  const maxLanes = options.maxLanes ?? 3;
  const tasks = options.tasks || [];
  const kind = options.kind || 'project';
  // Optional overrides let a goal be laid out on the same rails as projects
  // (goals have no tasks of their own, and inherit color differently). The
  // defaults are exactly the project behavior, so existing callers are intact.
  const progressFor = options.progressFor || ((item, allTasks) => calculateProjectProgress(item.id, allTasks));
  const colorFor = options.colorFor || ((item) => item.color || 'bg-blue-500');
  const lanes = Array.from({ length: maxLanes }, () => ({ end: null }));
  const bars = [];
  let hidden = 0;

  const candidates = (projects || [])
    .filter((project) => project && project.status !== 'archived' && !project.archived)
    .map((project) => ({ project, range: projectDateRange(project) }))
    .filter(({ range }) => range && rangesIntersect(range.start, range.end, weekDates[0], weekDates[6]))
    .sort((a, b) => a.range.start.localeCompare(b.range.start)
      || b.range.end.localeCompare(a.range.end)
      || String(a.project.title || '').localeCompare(String(b.project.title || ''), 'zh-CN'));

  for (const { project, range } of candidates) {
    const clip = clipRangeToWeek(range, weekDates);
    if (!clip) continue;
    let laneIndex = lanes.findIndex((lane) => lane.end === null || lane.end < range.start);
    if (laneIndex < 0) {
      hidden += 1;
      continue;
    }
    lanes[laneIndex].end = range.end;
    const progress = progressFor(project, tasks);
    bars.push({
      ...clip,
      id: project.id,
      // A mixed input (goals + projects) carries its own kind; a plain project
      // list falls back to the option. Without this, goal bars would be
      // mislabelled as projects and clicking one would open the wrong panel.
      kind: project.kind || kind,
      title: project.title || '未命名计划',
      color: colorFor(project),
      progress,
      startDate: range.start,
      endDate: range.end,
      lane: laneIndex,
      status: project.status || 'active',
    });
  }

  const laneCount = bars.reduce((max, bar) => Math.max(max, bar.lane + 1), 0);
  return { bars, laneCount, hidden };
}

/**
 * 把目标(goals)规整成可画长期条的输入：目标有自己的起止日期与颜色，
 * 但任务挂在它的子项目上，所以进度用 calculateGoalProgress 而非项目进度。
 * 打上 kind:'goal'，点击时据此跳到计划界面聚焦该目标。
 */
export function goalBarItems(goals = []) {
  return (goals || [])
    .filter((goal) => goal && goal.status !== 'archived' && !goal.archived)
    .map((goal) => ({ ...goal, kind: 'goal' }));
}

/** 目标进度：按目标下所有子项目的任务计算，与 widget 的 calculateGoalProgress 同口径。 */
export function goalProgress(goal, projects, tasks) {
  return calculateGoalProgress(goal.id, projects || [], tasks || []);
}

/** 把 monthGridDates 的扁平单元格切成一周一周，保留前导和尾随日期。 */
export function weeksFromMonthCells(cells) {
  if (!Array.isArray(cells) || cells.length % 7 !== 0) return [];
  return Array.from({ length: cells.length / 7 }, (_, index) => {
    const weekCells = cells.slice(index * 7, index * 7 + 7);
    return {
      dates: weekCells.map((cell) => cell.dateStr),
      cells: weekCells,
    };
  });
}

/** 年视图用：统计某年 12 个月里有交集的长期项目，不把无日期项目算进去。 */
export function projectsIntersectingMonth(projects, year, month) {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  const end = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return (projects || []).filter((project) => {
    const range = projectDateRange(project);
    return range && rangesIntersect(range.start, range.end, start, end);
  });
}

/**
 * 某个月份的查看摘要：这个月有多少任务、完成多少、涉及多少个计划。
 * 只统计日期落在该月内的任务；`projectId` 有值时只看该计划的任务。
 */
export function monthSummary(tasks, year, month, projectId = null) {
  const prefix = `${year}-${String(month).padStart(2, '0')}-`;
  const inMonth = (tasks || []).filter((task) => typeof task?.date === 'string' && task.date.startsWith(prefix));
  const scoped = projectId ? inMonth.filter((task) => String(task.projectId) === String(projectId)) : inMonth;
  const completed = scoped.filter((task) => task.completed).length;
  const projectIds = new Set(scoped.map((task) => task.projectId).filter(Boolean));
  return {
    total: scoped.length,
    completed,
    completionRate: scoped.length ? completed / scoped.length : null,
    projectCount: projectIds.size,
  };
}

/** 按月查看时按计划收窄任务；projectId 为空表示全部。 */
export function filterTasksByProject(tasks, projectId = null) {
  if (!projectId) return tasks || [];
  return (tasks || []).filter((task) => String(task?.projectId) === String(projectId));
}
