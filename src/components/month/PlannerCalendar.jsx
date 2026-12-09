import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Circle, Flag, X } from 'lucide-react';
import { useDayPlannerCtx } from '../../context/DayPlannerContext.jsx';
import { useFeaturesCtx } from '../../context/FeaturesContext.jsx';
import { monthGridDates } from '../../utils/monthGrid.js';
import { formatLocalizedDate, localizedWeekdays } from '../../utils/localeFormatting.js';
import { dateToString } from '../../utils/taskUtils.js';
import { TAILWIND_TO_HEX, getProjectColor, taskColorToHex } from '../../utils/colorUtils.js';
import { calculateProjectProgress } from '../../utils/projectProgress.js';
import { getDayMarkText } from '../../utils/dayMarks.js';
import {
  filterTasksByProject,
  goalBarItems,
  goalProgress,
  layoutWeekProjectBars,
  monthSummary,
  projectDateRange,
  projectsIntersectingMonth,
  weeksFromMonthCells,
} from '../../utils/plannerCalendar.js';

/**
 * 清晰月历：每周一行，长期项目横跨多列，普通任务直接显示标题。
 * 与旧 MonthGrid 并存；这里只消费现有任务和项目，不持有第二份计划数据。
 */

const MAX_DAY_TASKS = 3;

function useCalendarText() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage || i18n.language || 'zh-CN';
  return {
    t: (key, fallback, options) => {
      if (typeof fallback === 'string') return t(key, { defaultValue: fallback, ...options });
      return t(key, options);
    },
    language,
  };
}

function TaskTitle({ task, onOpen, compact = false }) {
  const { t } = useCalendarText();
  const done = !!task.completed;
  const time = !compact && task.startTime && !task.isAllDay ? task.startTime.slice(0, 5) : '';
  return (
    <button
      type="button"
      data-planner-task={task.id}
      onClick={(event) => { event.stopPropagation(); onOpen?.(task); }}
      className={`group/task w-full min-w-0 flex items-center gap-1 rounded-md py-[3px] text-left leading-4 transition-colors
        ${compact ? 'px-0.5 text-[10px]' : 'px-1 text-[11px]'}
        hover:bg-blue-50 active:bg-blue-100/70 dark:hover:bg-blue-900/20 dark:active:bg-blue-900/30 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500
        ${done ? 'opacity-55' : ''}`}
      title={task.title}
    >
      {!compact && (
        <span className="mt-0.5 shrink-0" style={{ color: taskColorToHex(task.color, task.nativeCalendarColor) }}>
          {done ? <CheckCircle2 size={12} /> : <Circle size={12} />}
        </span>
      )}
      {compact && (
        <span className="h-3 w-[2px] shrink-0 rounded-full" style={{ backgroundColor: taskColorToHex(task.color, task.nativeCalendarColor) }} />
      )}
      {time && <span className="shrink-0 tabular-nums text-stone-400 dark:text-gray-500">{time}</span>}
      <span className={`min-w-0 flex-1 truncate ${done ? 'line-through' : 'text-stone-700 dark:text-gray-200'}`}>
        {task.title || t('plannerCalendar.untitledTask', '未命名任务')}
      </span>
    </button>
  );
}

function ProjectBar({ bar, compact = false, onOpen, hex: hexProp }) {
  const { t } = useCalendarText();
  const hex = hexProp || taskColorToHex(bar.color);
  const percent = bar.progress === null ? null : Math.round(bar.progress * 100);
  const label = percent === null
    ? t('plannerCalendar.noTaskBreakdown', '未拆每日任务')
    : `${percent}%`;
  return (
    <button
      type="button"
      data-planner-project-bar={bar.id}
      data-start-index={bar.startIndex}
      data-span={bar.span}
      data-lane={bar.lane}
      data-bar-kind={bar.kind || 'project'}
      onClick={(event) => { event.stopPropagation(); onOpen?.(bar); }}
      title={`${bar.title} · ${bar.startDate} → ${bar.endDate} · ${label}`}
      className={`pointer-events-auto absolute z-10 flex items-center overflow-hidden rounded-lg border px-2 text-left
        text-[11px] font-medium text-white ring-1 ring-black/5 shadow-sm transition-all hover:z-20 hover:-translate-y-px hover:shadow-md hover:brightness-110 active:translate-y-0
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${compact ? 'h-5' : 'h-6'}`}
      style={{
        left: `calc(${bar.startIndex * 100 / 7}% + 3px)`,
        width: `calc(${bar.span * 100 / 7}% - 6px)`,
        top: `${bar.lane * (compact ? 22 : 26)}px`,
        backgroundColor: hex,
        borderColor: hex,
        backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.24), rgba(255,255,255,0) 55%, rgba(0,0,0,0.06))',
      }}
    >
      {percent !== null && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-black/20"
          style={{ width: `${percent}%` }}
        />
      )}
      <span className="relative z-10 min-w-0 flex-1 truncate">
        {bar.clippedStart && <span className="mr-0.5">‹</span>}
        {bar.title}
        {bar.clippedEnd && <span className="ml-0.5">›</span>}
      </span>
      {bar.span >= 2 && <span className="relative z-10 ml-1 hidden shrink-0 text-[10px] text-white/85 xl:inline">{label}</span>}
    </button>
  );
}

function DayCell({ dateStr, inMonth, isToday, isSelected, tasks, onSelect, onOpenTask, compact, barSpace = 0, planText = '', reviewText = '', onEditMark, lit = null }) {
  const { t } = useCalendarText();
  const dayNumber = Number(dateStr.slice(8, 10));
  const visible = tasks.slice(0, compact ? 2 : MAX_DAY_TASKS);
  const remaining = tasks.length - visible.length;
  const litKind = lit && lit.dateStr === dateStr ? lit.kind : null;
  const markButton = (kind, filled, colorClass, label) => (
    <button
      type="button"
      data-day-mark={`${kind}:${dateStr}`}
      onClick={(event) => { event.stopPropagation(); onEditMark?.(dateStr, kind); }}
      aria-label={label}
      title={label}
      className="rounded p-0.5 hover:bg-stone-100 dark:hover:bg-gray-700"
    >
      <span className={`block h-1.5 w-1.5 rounded-full ${colorClass} ${litKind === kind ? 'mark-lit-pop' : ''} ${filled ? 'ring-2 ring-white/70 dark:ring-gray-800' : 'opacity-0 group-hover/cell:opacity-100 max-sm:opacity-20'}`} />
    </button>
  );
  return (
    <div
      data-planner-day={dateStr}
      data-in-month={inMonth ? 'true' : 'false'}
      data-today={isToday ? 'true' : undefined}
      className={`group/cell relative min-w-0 border-r border-b border-stone-200/80 transition-colors dark:border-gray-700/80
        ${inMonth ? 'bg-white hover:bg-blue-50/40 dark:bg-gray-800 dark:hover:bg-blue-900/10' : 'bg-stone-50/60 hover:bg-stone-100/60 dark:bg-gray-900/40 dark:hover:bg-gray-800/40'}
        ${!isSelected && isToday ? 'bg-blue-50/40 dark:bg-blue-900/15' : ''}
        ${isSelected ? 'bg-blue-50/70 ring-2 ring-inset ring-blue-500 dark:bg-blue-900/20' : ''}`}
    >
      <div className="flex h-7 items-center gap-1 px-1.5 pt-1">
        <button
          type="button"
          onClick={() => onSelect(dateStr)}
          aria-label={t('plannerCalendar.selectDay', '选择 {{date}}', { date: dateStr })}
          className="-m-0.5 flex items-center gap-1 rounded-md p-0.5 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-gray-700"
        >
          <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs font-semibold tabular-nums transition-transform active:scale-95
            ${isToday ? 'bg-blue-600 text-white shadow-sm' : inMonth ? 'text-stone-800 dark:text-gray-100' : 'text-stone-400 dark:text-gray-500'}`}>
            {dayNumber}
          </span>
          {tasks.some((task) => task.deadline) && <Flag size={11} className="text-rose-500" aria-hidden="true" />}
        </button>
        <span className="ml-auto flex items-center gap-0.5">
          {markButton(
            'plan',
            !!planText,
            'bg-amber-400',
            planText
              ? t('dayMark.planHas', '{{date}} 已有计划，点击查看', { date: dateStr })
              : t('dayMark.planNone', '{{date}} 写计划', { date: dateStr }),
          )}
          {markButton(
            'review',
            !!reviewText,
            'bg-rose-500',
            reviewText
              ? t('dayMark.reviewHas', '{{date}} 已有复盘，点击查看', { date: dateStr })
              : t('dayMark.reviewNone', '{{date}} 写复盘', { date: dateStr }),
          )}
        </span>
      </div>
      <div className="px-0.5 pb-1" style={{ paddingTop: barSpace + 2 }}>
        {visible.map((task) => <TaskTitle key={task.id} task={task} onOpen={onOpenTask} compact={compact} />)}
        {remaining > 0 && (
          <button
            type="button"
            onClick={() => onSelect(dateStr)}
            className="ml-1.5 rounded px-1 py-0.5 text-[10px] font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20"
          >
            {t('plannerCalendar.moreTasks', '还有 {{count}} 条', { count: remaining })}
          </button>
        )}
      </div>
    </div>
  );
}

export default function PlannerCalendar({ year, month, itemsForDate, compact = false, onSelectDay, marks = { plan: {}, review: {} }, onEditMark, lit = null }) {
  const { t, language } = useCalendarText();
  const { selectedDate, goToDate, openMobileEditTask, tasks, unscheduledTasks, weekStartDay = 1 } = useDayPlannerCtx();
  const {
    projects = [], goals = [], goalsProjectsEnabled, setPlannerProjectId,
    setGoalsDashboardFocusId, setGoalsDashboardFocusProjectId,
    setGoalsDashboardFocusTab, setDesktopSpace, isVisibleForUser,
    calendarFocusProjectId,
  } = useFeaturesCtx();
  const todayStr = dateToString(new Date());
  const selectedStr = dateToString(selectedDate);
  const grid = useMemo(() => monthGridDates(year, month, weekStartDay), [year, month, weekStartDay]);
  const weeks = useMemo(() => weeksFromMonthCells(grid.cells), [grid.cells]);
  const allTasks = useMemo(() => [...(tasks || []), ...(unscheduledTasks || [])]
    .filter((task) => !isVisibleForUser || isVisibleForUser(task)), [tasks, unscheduledTasks, isVisibleForUser]);
  const visibleProjects = useMemo(() => projects
    .filter((project) => project && project.status !== 'archived' && !project.archived)
    .filter((project) => !isVisibleForUser || isVisibleForUser(project)), [projects, isVisibleForUser]);
  // 目标也画长期条：与项目同一套轨道，颜色用 getProjectColor 口径，
  // 进度按目标下所有子项目的任务算（与 widget 一致）。
  const visibleGoals = useMemo(() => goalBarItems(goals)
    .filter((goal) => !isVisibleForUser || isVisibleForUser(goal)), [goals, isVisibleForUser]);
  const goalsById = useMemo(() => Object.fromEntries(visibleGoals.map((g) => [g.id, g])), [visibleGoals]);
  const weekdays = useMemo(() => localizedWeekdays('short', language), [language]);
  const orderedWeekdays = useMemo(() => [...weekdays.slice(weekStartDay), ...weekdays.slice(0, weekStartDay)], [weekdays, weekStartDay]);
  // 颜色与项目卡片/小组件同一口径：getProjectColor（含目标继承），不再写死 bg-blue-500。
  const projectHexById = useMemo(() => {
    const map = {};
    visibleProjects.forEach((project) => {
      const goal = (goals || []).find((item) => item.id === project.goalId);
      map[project.id] = TAILWIND_TO_HEX[getProjectColor(project, goal)] || '#3b82f6';
    });
    return map;
  }, [visibleProjects, goals]);

  // 按月查看：本月有交集的计划、任务统计、按计划筛选。筛选只影响本组件，
  // 不改全局 projectFilter，避免联动到时间线等其他视图。
  const [filterProjectId, setFilterProjectId] = useState(null);
  // 从计划卡片「在日历中查看」过来时，自动只看这个计划。
  useEffect(() => {
    if (calendarFocusProjectId) setFilterProjectId(calendarFocusProjectId);
  }, [calendarFocusProjectId]);
  const monthProjects = useMemo(
    () => projectsIntersectingMonth(visibleProjects, year, month),
    [visibleProjects, year, month],
  );
  // 切到没有该计划的月份时自动视为「全部」，但不清掉选择：切回来仍保留。
  const activeFilter = filterProjectId && monthProjects.some((p) => p.id === filterProjectId) ? filterProjectId : null;
  const summary = useMemo(() => monthSummary(allTasks, year, month, activeFilter), [allTasks, year, month, activeFilter]);
  const scopedTasks = useMemo(() => filterTasksByProject(allTasks, activeFilter), [allTasks, activeFilter]);
  const scopedProjectIds = useMemo(() => new Set(scopedTasks.map((task) => task.projectId).filter(Boolean)), [scopedTasks]);
  const barProjects = useMemo(
    () => projectsIntersectingMonth(visibleProjects, year, month)
      .filter((project) => !activeFilter || project.id === activeFilter),
    [visibleProjects, year, month, activeFilter],
  );
  // 目标与项目合成一类条形输入，交给同一套轨道布局。筛选只作用于项目，
  // 因为目标没有直属任务；目标条在有筛选时仍然显示，方便对照。
  const barItems = useMemo(
    () => [
      ...barProjects.map((p) => ({ ...p, kind: 'project' })),
      ...projectsIntersectingMonth(visibleGoals, year, month).map((g) => ({ ...g, kind: 'goal' })),
    ],
    [barProjects, visibleGoals, year, month],
  );

  const openBar = (bar) => {
    if (!bar?.id) return;
    if (bar.kind === 'goal') {
      // 目标跳到计划界面并聚焦该目标（跨视图联动）。
      setGoalsDashboardFocusId?.(bar.id);
      setGoalsDashboardFocusTab?.('goals');
      setDesktopSpace?.('goals');
      return;
    }
    setPlannerProjectId?.(bar.id);
  };
  const selectDay = (dateStr) => (onSelectDay || goToDate)?.(dateStr);

  return (
    <div data-planner-calendar={`${year}-${String(month).padStart(2, '0')}`} className="flex h-full min-h-0 flex-col bg-white dark:bg-gray-800">
      {goalsProjectsEnabled && (
        <div data-planner-month-bar className="flex shrink-0 items-center gap-2 border-b border-stone-200 bg-stone-50/70 px-2.5 py-2 text-[11px] dark:border-gray-700 dark:bg-gray-900/30">
          <span data-month-overview className="shrink-0 font-semibold text-stone-700 dark:text-gray-200">
            {t('plannerCalendar.monthOverview', '本月')}
            {' · '}
            <span className="font-normal text-stone-500 dark:text-gray-400">
              {t('plannerCalendar.projectCount', '{{count}} 个计划', { count: monthProjects.length })}
              {' · '}
              {t('plannerCalendar.completedOf', '完成 {{done}}/{{total}}', { done: summary.completed, total: summary.total })}
            </span>
          </span>
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
            <button
              type="button"
              data-month-filter="all"
              aria-pressed={!activeFilter}
              onClick={() => setFilterProjectId(null)}
              className={`shrink-0 rounded-full border px-2.5 py-1 shadow-sm transition-all hover:shadow ${!activeFilter
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-stone-300 bg-white/70 text-stone-500 hover:bg-stone-100 dark:border-gray-600 dark:bg-transparent dark:text-gray-400 dark:hover:bg-gray-700'}`}
            >
              {t('plannerCalendar.filterAll', '全部')}
            </button>
            {monthProjects.map((project) => {
              const progress = calculateProjectProgress(project.id, allTasks);
              const pct = progress === null ? null : Math.round(progress * 100);
              const active = activeFilter === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  data-month-filter={project.id}
                  aria-pressed={active}
                  onClick={() => setFilterProjectId(active ? null : project.id)}
                  className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 shadow-sm transition-all hover:shadow ${active
                    ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
                    : 'border-stone-300 bg-white/70 text-stone-600 hover:bg-stone-100 dark:border-gray-600 dark:bg-transparent dark:text-gray-300 dark:hover:bg-gray-700'}`}
                  title={project.title}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: projectHexById[project.id] || '#3b82f6' }} />
                  <span className="max-w-[9rem] truncate">{project.title}</span>
                  {pct !== null && <span className="tabular-nums opacity-70">{pct}%</span>}
                </button>
              );
            })}
          </div>
          {activeFilter && (
            <button
              type="button"
              data-month-filter-clear
              onClick={() => setFilterProjectId(null)}
              className="flex shrink-0 items-center gap-0.5 rounded px-1.5 py-0.5 text-stone-500 hover:bg-stone-100 dark:text-gray-400 dark:hover:bg-gray-700"
              aria-label={t('plannerCalendar.clearFilter', '清除筛选')}
            >
              <X size={12} /> {t('plannerCalendar.clearFilter', '清除')}
            </button>
          )}
        </div>
      )}
      <div className="grid shrink-0 grid-cols-7 border-b border-stone-200 bg-stone-50/60 dark:border-gray-700 dark:bg-gray-900/30">
        {orderedWeekdays.map((name, index) => (
          <div key={`${name}-${index}`} className="py-1.5 text-center text-[11px] font-semibold text-stone-500 dark:text-gray-400">
            {name}
          </div>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col">
        {weeks.map((week) => {
          const layout = layoutWeekProjectBars(barItems, week.dates, {
            maxLanes: compact ? 2 : 3,
            tasks: scopedTasks,
            progressFor: (item, allTasks) => item.kind === 'goal'
              ? goalProgress(item, visibleProjects, allTasks)
              : calculateProjectProgress(item.id, allTasks),
            colorFor: (item) => item.kind === 'goal'
              ? (item.color || 'bg-blue-500')
              : getProjectColor(item, goalsById[item.goalId]),
          });
          return (
            <section
              key={week.dates[0]}
              data-planner-week={week.dates[0]}
              className="relative grid grid-cols-7 border-b border-stone-200 dark:border-gray-700"
              style={{ minHeight: `${104 + layout.laneCount * (compact ? 22 : 26)}px`, flex: `${1 + layout.laneCount * 0.35} 1 0` }}
            >
              <div className="pointer-events-none absolute left-0 right-0 z-10" style={{ top: 30, height: layout.laneCount * (compact ? 22 : 26) }}>
                {layout.bars.map((bar) => (
                  <ProjectBar
                    key={`${bar.kind}-${bar.id}`}
                    bar={bar}
                    compact={compact}
                    onOpen={openBar}
                    hex={bar.kind === 'project' ? projectHexById[bar.id] : undefined}
                  />
                ))}
              </div>
              {layout.hidden > 0 && (
                <span className="absolute right-1 top-1 z-20 rounded bg-stone-100 px-1 text-[10px] text-stone-500 dark:bg-gray-700 dark:text-gray-300">
                  {t('plannerCalendar.hiddenProjects', '另有 {{count}} 个长期计划', { count: layout.hidden })}
                </span>
              )}
              {week.cells.map((cell) => {
                const dayItems = itemsForDate?.(cell.dateStr) || [];
                const items = dayItems.filter((item) => item?.kind !== 'routine');
                const merged = items
                  .map((item) => {
                    if (item.kind !== 'deadline') return item;
                    const sourceId = String(item.id || '').replace(/^deadline-/, '');
                    return allTasks.find((task) => String(task.id) === sourceId) || { ...item, title: t('plannerCalendar.deadline', '截止事项') };
                  })
                  // 按月查看时按计划收窄：只看该计划的任务，独立任务暂不显示。
                  .filter((task) => !activeFilter || (task.projectId && String(task.projectId) === String(activeFilter)));
                return (
                  <DayCell
                    key={cell.dateStr}
                    dateStr={cell.dateStr}
                    inMonth={cell.inMonth}
                    isToday={cell.dateStr === todayStr}
                    isSelected={cell.dateStr === selectedStr}
                    tasks={merged}
                    onSelect={selectDay}
                    onOpenTask={(task) => openMobileEditTask?.(task, !task.date)}
                    compact={compact}
                    barSpace={layout.laneCount * (compact ? 22 : 26)}
                    planText={getDayMarkText(marks.plan, cell.dateStr)}
                    reviewText={getDayMarkText(marks.review, cell.dateStr)}
                    onEditMark={onEditMark}
                    lit={lit}
                  />
                );
              })}
            </section>
          );
        })}
        </div>
      </div>
      <div data-planner-month-footer className="flex shrink-0 items-center gap-2 overflow-x-auto border-t border-stone-200 bg-stone-50/60 px-3 py-2 text-[10px] text-stone-500 dark:border-gray-700 dark:bg-gray-900/30 dark:text-gray-400">
        {activeFilter ? (
          <span className="shrink-0">
            {t('plannerCalendar.onlyShowing', '只显示：{{title}}，点上方「全部」恢复', {
              title: monthProjects.find((project) => project.id === activeFilter)?.title || '',
            })}
          </span>
        ) : monthProjects.length > 0 ? (
          <span className="shrink-0">{t('plannerCalendar.longTermHint', '彩色横条是长期计划，点上方计划名可只查看它')}</span>
        ) : null}
        <span data-planner-legend className="ml-auto flex shrink-0 items-center gap-2">
          <span>{t('dayMark.legendTask', '文字=任务')}</span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            {t('dayMark.legendPlan', '计划')}
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            {t('dayMark.legendReview', '复盘')}
          </span>
        </span>
      </div>
    </div>
  );
}

/** 年视图：12 个月缩略格，标出今天、选中日和有长期计划的月份。 */
export function PlannerYearCalendar({ year, onPickMonth }) {
  const { t, language } = useCalendarText();
  const { selectedDate, goToDate, weekStartDay = 1 } = useDayPlannerCtx();
  const {
    projects = [], goals = [], setPlannerProjectId,
    setGoalsDashboardFocusId, setGoalsDashboardFocusTab, setDesktopSpace, isVisibleForUser,
  } = useFeaturesCtx();
  const visibleProjects = useMemo(() => projects
    .filter((project) => project && project.status !== 'archived' && !project.archived)
    .filter((project) => !isVisibleForUser || isVisibleForUser(project)), [projects, isVisibleForUser]);
  const visibleGoals = useMemo(() => goalBarItems(goals)
    .filter((goal) => !isVisibleForUser || isVisibleForUser(goal)), [goals, isVisibleForUser]);
  const openYearBar = (item) => {
    if (item.kind === 'goal') {
      setGoalsDashboardFocusId?.(item.id);
      setGoalsDashboardFocusTab?.('goals');
      setDesktopSpace?.('goals');
      return;
    }
    setPlannerProjectId?.(item.id);
  };
  const weekdays = useMemo(() => localizedWeekdays('narrow', language), [language]);
  const orderedWeekdays = useMemo(() => [...weekdays.slice(weekStartDay), ...weekdays.slice(0, weekStartDay)], [weekdays, weekStartDay]);
  const today = new Date();
  const selectedStr = dateToString(selectedDate);
  const monthNames = useMemo(() => Array.from({ length: 12 }, (_, index) =>
    formatLocalizedDate(new Date(year, index, 1, 12), { month: 'long' }, language)), [year, language]);

  return (
    <div data-planner-year={year} className="h-full overflow-y-auto bg-stone-50 p-3 dark:bg-gray-900 sm:p-5">
      <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {monthNames.map((name, index) => {
          const month = index + 1;
          const { cells } = monthGridDates(year, month, weekStartDay);
          const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
          const endDay = new Date(year, month, 0).getDate();
          const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(endDay).padStart(2, '0')}`;
          const intersects = (item) => {
            const range = projectDateRange(item);
            return range && range.start <= monthEnd && range.end >= monthStart;
          };
          const activeProjects = visibleProjects.filter(intersects);
          // 目标也计入本月的长期计划，与项目一起出现在年视图。
          const activeGoals = visibleGoals.filter(intersects);
          const activeBars = [
            ...activeProjects.map((p) => ({ ...p, kind: 'project' })),
            ...activeGoals.map((g) => ({ ...g, kind: 'goal' })),
          ];
          return (
            <section key={name} data-planner-year-month={month} className="rounded-xl border border-stone-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
              <div className="mb-2 flex items-center justify-between gap-2">
                <button type="button" onClick={() => onPickMonth?.(year, month)} className="whitespace-nowrap text-sm font-semibold text-stone-800 hover:text-blue-600 dark:text-gray-100">
                  {name}
                </button>
                {activeBars.length > 0 && (
                  <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
                    {t('plannerCalendar.projectsThisMonth', '{{count}} 个计划', { count: activeBars.length })}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-7 gap-y-1 text-center">
                {orderedWeekdays.map((day) => (
                  <span key={day} className="text-[9px] text-stone-400">{day}</span>
                ))}
                {cells.map((cell) => {
                  const isToday = cell.dateStr === dateToString(today) && year === today.getFullYear();
                  const selected = cell.dateStr === selectedStr;
                  const hasProject = activeBars.some((item) => {
                    const range = projectDateRange(item);
                    return range && cell.dateStr >= range.start && cell.dateStr <= range.end;
                  });
                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      data-year-date={cell.dateStr}
                      onClick={() => { goToDate?.(cell.dateStr); onPickMonth?.(year, month, 'day'); }}
                      className={`relative mx-auto flex h-6 w-6 items-center justify-center rounded-md text-[10px] tabular-nums
                        ${cell.inMonth ? 'text-stone-700 dark:text-gray-200' : 'text-stone-300 dark:text-gray-600'}
                        ${isToday ? 'bg-blue-600 font-bold text-white' : selected ? 'ring-1 ring-blue-500' : 'hover:bg-stone-100 dark:hover:bg-gray-700'}`}
                    >
                      {Number(cell.dateStr.slice(8, 10))}
                      {hasProject && <span className="absolute bottom-0 h-0.5 w-2.5 rounded-full bg-orange-400" />}
                    </button>
                  );
                })}
              </div>
              {activeBars.length > 0 && (
                <div className="mt-2 space-y-1 border-t border-stone-100 pt-1.5 dark:border-gray-700">
                  {activeBars.slice(0, 2).map((item) => (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      data-year-bar-kind={item.kind}
                      onClick={() => openYearBar(item)}
                      className="flex w-full items-center gap-1 truncate text-left text-[10px] text-stone-500 hover:text-blue-600 dark:text-gray-400"
                    >
                      {item.kind === 'goal' && <Flag size={10} className="shrink-0" />}
                      <span className="truncate">{item.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
