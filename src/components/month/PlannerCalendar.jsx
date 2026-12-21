import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CheckCircle2, ChevronDown, ChevronUp, Circle, Flag, Plus, X } from 'lucide-react';
import { useDayPlannerCtx } from '../../context/DayPlannerContext.jsx';
import { useFeaturesCtx } from '../../context/FeaturesContext.jsx';
import { monthGridDates } from '../../utils/monthGrid.js';
import { formatLocalizedDate, localizedWeekdays } from '../../utils/localeFormatting.js';
import { dateToString } from '../../utils/taskUtils.js';
import { TAILWIND_TO_HEX, getProjectColor, taskColorToHex } from '../../utils/colorUtils.js';
import { calculateProjectProgress } from '../../utils/projectProgress.js';
import { getDayMarkText } from '../../utils/dayMarks.js';
import { DAILY_PRIORITIES, dailyPriorityMeta, groupDailyTasks, isDailyPlanTask, nextDailyPriority } from '../../utils/dailyTaskPlan.js';
import DailyTaskComposer from '../day/DailyTaskComposer.jsx';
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

function composerDateLabel(dateStr, language) {
  try {
    return formatLocalizedDate(new Date(`${dateStr}T12:00:00`), { month: 'long', day: 'numeric', weekday: 'short' }, language);
  } catch {
    return dateStr;
  }
}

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

function PriorityPlanTask({ task, compact = false, onOpen, onToggle, onCyclePriority }) {
  const done = Boolean(task.completed);
  const meta = dailyPriorityMeta(task.priority);
  const next = dailyPriorityMeta(nextDailyPriority(task.priority));
  const title = task.title || '未命名任务';
  return (
    <div
      data-planner-task={task.id}
      data-task-priority={meta.key}
      className={`group/plan flex min-w-0 rounded-lg transition-colors duration-150 ${meta.softRowClass} ${compact ? 'flex-col items-stretch gap-0.5 px-0.5 py-1 sm:flex-row sm:items-center sm:gap-0.5 sm:py-0.5' : 'items-center gap-0.5 px-0.5 py-0.5'}`}
    >
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          data-planner-toggle={task.id}
          aria-label={`${done ? '标记为未完成' : '标记为已完成'}：${title}`}
          title={done ? '已完成，点击恢复为未完成' : '未完成，点击勾选完成'}
          onClick={(event) => { event.stopPropagation(); onToggle?.(task); }}
          className="group/tick flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-stone-100/80 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 dark:hover:bg-gray-700/60 dark:focus-visible:ring-offset-gray-800"
        >
          <span aria-hidden="true" className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border-[1.5px] transition-colors ${done ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500' : 'border-stone-300 bg-transparent text-transparent group-hover/tick:border-blue-400 dark:border-gray-500 dark:group-hover/tick:border-blue-400'}`}>
            {done && <Check size={9} strokeWidth={3.25} aria-hidden="true" />}
          </span>
        </button>
        <button
          type="button"
          data-planner-priority={task.id}
          data-priority-badge={meta.key}
          aria-label={`优先级：${meta.fullName}。点击切换为${next.fullName}`}
          title={`${meta.fullName} · 点击切换为${next.label}`}
          onClick={(event) => { event.stopPropagation(); onCyclePriority?.(task, next.value); }}
          className="flex h-6 shrink-0 items-center justify-center gap-0.5 rounded-md px-0.5 text-[10px] font-semibold leading-none text-stone-500 transition-colors duration-150 hover:bg-stone-100/80 hover:text-stone-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-400 dark:hover:bg-gray-700/60 dark:hover:text-gray-100"
        >
          <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`} />
          <span>{meta.label}</span>
        </button>
      </div>
      <button
        type="button"
        data-planner-task-title={task.id}
        title={`${title} · 打开任务详情`}
        onClick={(event) => { event.stopPropagation(); onOpen?.(task); }}
        className={`min-w-0 truncate rounded-md px-0.5 text-left leading-4 transition-colors hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:text-blue-300 ${compact ? 'w-full py-0.5 text-[11px] sm:w-auto sm:flex-1 sm:py-0 sm:text-[10px]' : 'flex-1 text-[11px]'} ${done ? 'text-stone-500 line-through decoration-stone-400/70 dark:text-gray-400 dark:decoration-gray-500' : 'font-medium text-stone-800 dark:text-gray-100'}`}
      >
        {title}
      </button>
    </div>
  );
}

function ProjectBar({ bar, compact = false, dense = false, onOpen, hex: hexProp, onRename }) {
  const { t } = useCalendarText();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(bar.title);
  const hex = hexProp || taskColorToHex(bar.color);
  const percent = bar.progress === null ? null : Math.round(bar.progress * 100);
  const label = percent === null
    ? t('plannerCalendar.noTaskBreakdown', '未拆每日任务')
    : `${percent}%`;
  const boxStyle = {
    left: `calc(${bar.startIndex * 100 / 7}% + 3px)`,
    width: `calc(${bar.span * 100 / 7}% - 6px)`,
    top: `${bar.lane * (dense ? 16 : compact ? 22 : 26)}px`,
    backgroundColor: hex,
    borderColor: hex,
    backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.24), rgba(255,255,255,0) 55%, rgba(0,0,0,0.06))',
  };
  const commit = () => {
    const next = draft.trim();
    setEditing(false);
    if (next && next !== bar.title) onRename?.(bar.id, next);
    else setDraft(bar.title);
  };
  if (editing) {
    return (
      <div
        data-planner-project-bar={bar.id}
        data-planner-bar-editing="true"
        className={`pointer-events-auto absolute z-30 flex items-center overflow-hidden rounded-lg border ${dense ? 'px-1 h-3.5' : 'px-2 ' + (compact ? 'h-5' : 'h-6')}`}
        style={boxStyle}
        onClick={(event) => event.stopPropagation()}
      >
        <input
          autoFocus
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') { event.preventDefault(); commit(); }
            if (event.key === 'Escape') { setDraft(bar.title); setEditing(false); }
          }}
          aria-label="改长期计划的名字"
          className="relative z-10 w-full min-w-0 bg-transparent text-[11px] font-medium text-white outline-none placeholder:text-white/60"
        />
      </div>
    );
  }
  return (
    <button
      type="button"
      data-planner-project-bar={bar.id}
      data-start-index={bar.startIndex}
      data-span={bar.span}
      data-lane={bar.lane}
      data-bar-kind={bar.kind || 'project'}
      onClick={(event) => { event.stopPropagation(); onOpen?.(bar); }}
      onDoubleClick={(event) => { event.stopPropagation(); setDraft(bar.title); setEditing(true); }}
      title={`${bar.title} · ${bar.startDate} → ${bar.endDate} · ${label}（双击改名）`}
      className={`pointer-events-auto absolute z-10 flex items-center overflow-hidden rounded-lg border ${dense ? 'rounded px-1' : 'px-2'} text-left
        ${dense ? 'text-[9px]' : 'text-[11px]'} font-medium text-white ring-1 ring-black/5 shadow-sm transition-all hover:z-20 hover:-translate-y-px hover:shadow-md hover:brightness-110 active:translate-y-0
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${dense ? 'h-3.5' : compact ? 'h-5' : 'h-6'}`}
      style={boxStyle}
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
      {!dense && bar.span >= 2 && <span className="relative z-10 ml-1 hidden shrink-0 text-[10px] text-white/85 xl:inline">{label}</span>}
    </button>
  );
}

function DayCell({
  dateStr, inMonth, isToday, isSelected, tasks, onSelect, onOpenTask, onOpenComposer, onCloseComposer,
  onCreateTask, onToggleTask, onCyclePriority, composerOpen = false, compact = false, barSpace = 0, reviewText = '', onEditMark, lit = null,
}) {
  const { t } = useCalendarText();
  const dayNumber = Number(dateStr.slice(8, 10));
  const dailyTasks = tasks.filter(isDailyPlanTask);
  const groups = groupDailyTasks(dailyTasks);
  const otherTasks = tasks.filter((task) => !isDailyPlanTask(task));
  const visibleOthers = otherTasks.slice(0, compact ? 2 : MAX_DAY_TASKS);
  const remaining = otherTasks.length - visibleOthers.length;
  const litKind = lit && lit.dateStr === dateStr ? lit.kind : null;
  const reviewState = reviewText ? 'done' : 'none';
  return (
    <div
      data-planner-day={dateStr}
      data-in-month={inMonth ? 'true' : 'false'}
      data-today={isToday ? 'true' : undefined}
      data-composer-open={composerOpen ? 'true' : undefined}
      onClick={() => onSelect(dateStr)}
      role="group"
      aria-label={t('plannerCalendar.dayCell', '{{date}} 的日程', { date: dateStr })}
      className={`group/cell relative flex min-w-0 cursor-pointer flex-col border-r border-b border-stone-200/80 transition-colors dark:border-gray-700/80
        ${inMonth ? 'bg-white hover:bg-blue-50/40 dark:bg-gray-800 dark:hover:bg-blue-900/10' : 'bg-stone-50/60 hover:bg-stone-100/60 dark:bg-gray-900/40 dark:hover:bg-gray-800/40'}
        ${!isSelected && isToday ? 'bg-blue-50 dark:bg-blue-900/15' : ''}
        ${isSelected ? 'bg-blue-50 ring-2 ring-inset ring-blue-500 dark:bg-blue-900/20' : ''}
        ${composerOpen && !isSelected ? 'bg-blue-50 ring-2 ring-inset ring-blue-500 dark:bg-gray-700' : ''}`}
    >
      <div className="flex h-7 items-center gap-1 px-1.5 pt-1">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); onSelect(dateStr); }}
          aria-label={t('plannerCalendar.selectDay', '选择 {{date}}', { date: dateStr })}
          className="-m-0.5 flex items-center gap-1 rounded-md p-0.5 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-gray-700"
        >
          <span className={`inline-flex h-6 min-w-6 items-center justify-center rounded-md px-1 text-xs font-semibold tabular-nums transition-transform active:scale-95
            ${isToday ? 'bg-blue-600 text-white shadow-sm' : inMonth ? 'text-stone-800 dark:text-gray-100' : 'text-stone-400 dark:text-gray-500'}`}>
            {dayNumber}
          </span>
          {tasks.some((task) => task.deadline) && <Flag size={11} className="text-rose-500" aria-hidden="true" />}
        </button>
        <span className="relative z-10 ml-auto flex items-center gap-0.5">
          <button
            type="button"
            data-day-mark={`review:${dateStr}`}
            data-day-mark-state={reviewState}
            onClick={(event) => { event.stopPropagation(); onEditMark?.(dateStr, 'review'); }}
            aria-label={reviewState === 'done' ? '复盘：有' : '复盘：没有'}
            title={reviewState === 'done' ? '复盘：已写 · 点击编辑' : '复盘：还没写 · 点击填写'}
            className="rounded p-0.5 hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:hover:bg-gray-700"
          >
            <span className={`block h-2 w-2 rounded-full transition-colors ${litKind === 'review' ? 'mark-lit-pop' : ''} ${
              reviewState === 'done' ? 'bg-rose-500 shadow-sm' : 'border-[1.5px] border-stone-300 bg-transparent dark:border-gray-600'
            }`} />
          </button>
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 px-0.5 pb-1" style={{ paddingTop: barSpace + 6 }}>
        {groups.map((group) => (
          <div key={group.key} data-priority-group={group.key} role="group" aria-label={group.fullName} className="min-w-0 space-y-px">
            {!compact && (
              <div data-priority-group-heading={group.key} className="flex items-center gap-1 px-1.5 pb-0.5 pt-0.5 text-[9px] font-semibold leading-3 text-stone-500 dark:text-gray-400">
                <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${group.dotClass}`} />
                <span>{group.fullName}</span>
                <span className="ml-auto font-normal tabular-nums opacity-70">{group.tasks.length}</span>
              </div>
            )}
            {group.tasks.map((task) => (
              <PriorityPlanTask key={task.id} task={task} compact={compact} onOpen={onOpenTask} onToggle={onToggleTask} onCyclePriority={onCyclePriority} />
            ))}
          </div>
        ))}
        {visibleOthers.map((task) => <TaskTitle key={task.id} task={task} onOpen={onOpenTask} compact={compact} />)}
        {remaining > 0 && (
          <button
            type="button"
            onClick={(event) => { event.stopPropagation(); onSelect(dateStr); }}
            className="ml-1.5 rounded px-1 py-0.5 text-left text-[10px] font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20"
          >
            {t('plannerCalendar.moreTasks', '还有 {{count}} 条', { count: remaining })}
          </button>
        )}
        <div className="mt-auto pt-0.5">
          {composerOpen ? (
            compact ? (
              <div data-mobile-composer-anchor={dateStr} className="flex min-h-6 w-full items-center justify-center gap-0.5 rounded-md bg-blue-100 px-0.5 py-1 text-[10px] font-medium text-blue-700 dark:bg-gray-800 dark:text-blue-300">
                <Plus size={10} aria-hidden="true" /><span>填写中</span>
              </div>
            ) : (
              <DailyTaskComposer variant="cell" dateStr={dateStr} onCreate={onCreateTask} onCancel={onCloseComposer} />
            )
          ) : (
            <button
              type="button"
              data-planner-add-task={dateStr}
              aria-label={`在 ${dateStr} 添加任务`}
              title="在此日期直接录入任务"
              onClick={(event) => { event.stopPropagation(); onOpenComposer?.(dateStr); }}
              className={`flex w-full items-center justify-center gap-1 rounded-lg font-medium transition-colors duration-150 hover:bg-blue-50 hover:text-blue-700 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-blue-500/10 dark:hover:text-blue-300 ${compact ? 'min-h-6 px-0.5 py-0.5 text-[10px] text-stone-500 dark:text-gray-400' : `min-h-7 px-1 py-1 text-[10px] ${isSelected ? 'text-stone-500 opacity-70 dark:text-gray-400' : 'text-stone-500 opacity-0 group-hover/cell:opacity-100 group-focus-within/cell:opacity-100 dark:text-gray-400'}`}`}
            >
              <Plus size={compact ? 10 : 12} aria-hidden="true" />
              <span>{compact ? '添加' : '添加任务'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PlannerCalendar({ year, month, itemsForDate, compact = false, onSelectDay, marks = { plan: {}, review: {} }, onEditMark, lit = null }) {
  const { t, language } = useCalendarText();
  const { selectedDate, goToDate, openMobileEditTask, tasks, unscheduledTasks, weekStartDay = 1, addDailyTask, updateDailyTaskPriority, toggleComplete } = useDayPlannerCtx();
  const {
    projects = [], goals = [], goalsProjectsEnabled, setPlannerProjectId,
    setGoalsDashboardFocusId, setGoalsDashboardFocusProjectId,
    setGoalsDashboardFocusTab, setDesktopSpace, isVisibleForUser,
    calendarFocusProjectId, updateProject,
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
  // 哪一格正展开内联录入框；状态只在本月历里，不触发弹窗或全局日期跳转。
  const [composerDate, setComposerDate] = useState(null);
  // 长列表不是“挤扁”而是真正可滚动：几何只负责不重叠，超出高度时由这个滚动视口承接。
  // 用可观察的状态给出上下滚动控件，也让键盘、触屏和鼠标用户都能到达末尾日期。
  const scrollRef = useRef(null);
  const scrollContentRef = useRef(null);
  const scrollFrameRef = useRef(null);
  useEffect(() => {
    setComposerDate(null);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [year, month]);
  const [scrollEdges, setScrollEdges] = useState({ canUp: false, canDown: false });
  const syncScrollEdges = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const next = { canUp: el.scrollTop > 1, canDown: maxScroll - el.scrollTop > 1 };
    setScrollEdges((prev) => (prev.canUp === next.canUp && prev.canDown === next.canDown ? prev : next));
  }, []);
  const handleCalendarScroll = useCallback(() => {
    if (typeof requestAnimationFrame !== 'function') { syncScrollEdges(); return; }
    if (scrollFrameRef.current !== null) return;
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      syncScrollEdges();
    });
  }, [syncScrollEdges]);
  useEffect(() => {
    syncScrollEdges();
    const el = scrollRef.current;
    const content = scrollContentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(syncScrollEdges);
    observer.observe(el);
    if (content) observer.observe(content);
    return () => observer.disconnect();
  }, [syncScrollEdges]);
  useEffect(() => {
    // Tasks, inline editors and month switches all change content height without necessarily scrolling.
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(syncScrollEdges) : null;
    return () => { if (raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf); };
  }, [tasks, unscheduledTasks, composerDate, year, month, compact, syncScrollEdges]);
  useEffect(() => () => {
    if (scrollFrameRef.current !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(scrollFrameRef.current);
  }, []);
  const scrollCalendarByPage = (direction) => {
    const el = scrollRef.current;
    if (!el || typeof el.scrollBy !== 'function') return;
    const amount = Math.max(160, Math.round(el.clientHeight * 0.72));
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ top: amount * direction, behavior: reduced ? 'auto' : 'smooth' });
  };
  const [showBars, setShowBars] = useState(() => {
    try {
      const v = localStorage.getItem('day-planner-show-project-bars');
      return v === null ? true : v === '1';
    } catch { return true; }
  });
  const toggleBars = () => {
    setShowBars((prev) => {
      const next = !prev;
      try { localStorage.setItem('day-planner-show-project-bars', next ? '1' : '0'); } catch { /* 忽略隐私模式写入失败 */ }
      return next;
    });
  };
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
            <button
              type="button"
              data-month-bars-toggle
              aria-pressed={showBars}
              onClick={toggleBars}
              title={showBars ? t('plannerCalendar.hideBars', '隐藏长期计划') : t('plannerCalendar.showBars', '显示长期计划')}
              className={`shrink-0 rounded-full border px-2.5 py-1 shadow-sm transition-all hover:shadow ${showBars
                ? 'border-stone-300 bg-white/70 text-stone-600 dark:border-gray-600 dark:bg-transparent dark:text-gray-300'
                : 'border-stone-300 bg-stone-100 text-stone-400 line-through dark:border-gray-600 dark:bg-gray-800 dark:text-gray-500'}`}
            >
              {t('plannerCalendar.barsToggle', '长期计划')}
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
      <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        data-planner-scroll
        onScroll={handleCalendarScroll}
        tabIndex={0}
        role="region"
        aria-label="月历内容，可上下滚动查看全部日期"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
      >
        <div ref={scrollContentRef} className="flex min-h-full flex-col">
        {weeks.map((week) => {
          const layout = layoutWeekProjectBars(barItems, week.dates, {
            maxLanes: 8,
            tasks: scopedTasks,
            progressFor: (item, allTasks) => item.kind === 'goal'
              ? goalProgress(item, visibleProjects, allTasks)
              : calculateProjectProgress(item.id, allTasks),
            colorFor: (item) => item.kind === 'goal'
              ? (item.color || 'bg-blue-500')
              : getProjectColor(item, goalsById[item.goalId]),
          });
          const dense = layout.laneCount > 3;
          const laneH = dense ? 16 : compact ? 22 : 26;
          const bandH = showBars ? layout.laneCount * laneH : 0;
          return (
            <React.Fragment key={week.dates[0]}>
            <section
              data-planner-week={week.dates[0]}
              className="relative grid grid-cols-7 border-b border-stone-200 dark:border-gray-700"
              // 桌面端留出可伸缩的空白周行：某周新增到三项任务时，它按内容增高，其余空周仍可收紧到 70px，整月一屏可见。移动端保留 92px 的触控行高。
              style={{ minHeight: `${(compact ? 92 : 70) + bandH}px`, flexGrow: 1 + bandH * 0.2, flexShrink: 0, flexBasis: 'auto' }}
            >
              {showBars && (
              <div
                data-planner-bars-band
                className="pointer-events-none absolute left-0 right-0 z-10 border-b border-dashed border-stone-300/70 bg-stone-100/60 dark:border-gray-600/70 dark:bg-gray-900/40"
                style={{ top: 30, height: bandH }}
              >
                {layout.bars.map((bar) => (
                  <ProjectBar
                    key={`${bar.kind}-${bar.id}`}
                    bar={bar}
                    compact={compact}
                    dense={dense}
                    onOpen={openBar}
                    hex={bar.kind === 'project' ? projectHexById[bar.id] : undefined}
                    onRename={bar.kind === 'project' ? (id, title) => updateProject?.(id, { title }) : undefined}
                  />
                ))}
              </div>
              )}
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
                // 计划任务以 tasks 为唯一事实源：即使某天的显示模型暂未包含它（例如刚完成的全天任务），也直接补进所属日期格。
                const seenIds = new Set(merged.map((task) => String(task.id)));
                for (const task of scopedTasks) {
                  if (isDailyPlanTask(task) && task.date === cell.dateStr && !seenIds.has(String(task.id))) {
                    merged.push(task);
                    seenIds.add(String(task.id));
                  }
                }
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
                    onOpenComposer={setComposerDate}
                    onCloseComposer={() => setComposerDate(null)}
                    composerOpen={composerDate === cell.dateStr}
                    onCreateTask={addDailyTask}
                    onToggleTask={(task) => toggleComplete?.(task.id, false)}
                    onCyclePriority={(task, nextPriority) => updateDailyTaskPriority?.(task.id, nextPriority)}
                    compact={compact}
                    barSpace={bandH}
                    reviewText={getDayMarkText(marks.review, cell.dateStr)}
                    onEditMark={onEditMark}
                    lit={lit}
                  />
                );
              })}
            </section>
            {compact && composerDate && week.dates.includes(composerDate) && (
              <section
                data-planner-mobile-composer={composerDate}
                data-task-date={composerDate}
                aria-label={`在 ${composerDateLabel(composerDate, language)} 添加任务`}
                className="shrink-0 border-b border-blue-200 bg-blue-50 px-3 py-3 dark:border-gray-700 dark:bg-gray-900"
              >
                <div className="mb-2 flex items-center gap-2 px-1">
                  <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400" />
                  <span className="text-xs font-semibold text-stone-800 dark:text-gray-100">添加到 {composerDateLabel(composerDate, language)}</span>
                  <span className="ml-auto text-[10px] text-stone-500 dark:text-gray-400">仅归属所选日期</span>
                </div>
                <DailyTaskComposer
                  variant="inline"
                  dateStr={composerDate}
                  onCreate={addDailyTask}
                  onCancel={() => setComposerDate(null)}
                  autoFocus
                />
              </section>
            )}
            </React.Fragment>
          );
        })}
        </div>
      </div>
      {(scrollEdges.canUp || scrollEdges.canDown) && (
        <div data-planner-scroll-controls className="flex shrink-0 items-center gap-2 border-t border-stone-200/80 bg-white px-3 py-1.5 dark:border-gray-700 dark:bg-gray-900">
          {scrollEdges.canUp && (
            <button
              type="button"
              data-planner-scroll-up
              aria-label="向上滚动日历"
              onClick={() => scrollCalendarByPage(-1)}
              className="flex h-8 shrink-0 items-center justify-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3 text-[11px] font-medium text-stone-600 transition-colors hover:bg-white hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700 dark:hover:text-blue-300"
            >
              <ChevronUp size={14} aria-hidden="true" /><span>回到上方</span>
            </button>
          )}
          {scrollEdges.canDown && (
            <button
              type="button"
              data-planner-scroll-down
              aria-label="向下滚动查看其余日历"
              onClick={() => scrollCalendarByPage(1)}
              className="ml-auto flex h-8 shrink-0 items-center justify-center gap-1 rounded-full bg-blue-600 px-3 text-[11px] font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:bg-blue-500 dark:hover:bg-blue-400 dark:focus-visible:ring-offset-gray-900"
            >
              <ChevronDown size={14} aria-hidden="true" /><span>下滑查看其余日历</span>
            </button>
          )}
        </div>
      )}
      </div>
      <div data-planner-month-footer className="flex shrink-0 items-center gap-2 overflow-x-auto border-t border-stone-200/80 bg-stone-50/80 px-4 py-2 text-[10px] text-stone-500 dark:border-gray-700/70 dark:bg-gray-900/35 dark:text-gray-400">
        {activeFilter ? (
          <span className="shrink-0">
            {t('plannerCalendar.onlyShowing', '只显示：{{title}}，点上方「全部」恢复', {
              title: monthProjects.find((project) => project.id === activeFilter)?.title || '',
            })}
          </span>
        ) : monthProjects.length > 0 ? (
          <span className="shrink-0">{t('plannerCalendar.longTermHint', '彩色横条是长期计划，点上方计划名可只查看它')}</span>
        ) : null}
        <span data-planner-legend className="ml-auto mr-24 inline-flex shrink-0 items-center gap-2.5 rounded-full border border-stone-200/80 bg-white px-3 py-1 text-[10px] leading-4 text-stone-500 shadow-sm shadow-stone-900/[0.03] dark:border-gray-700/70 dark:bg-gray-800 dark:text-gray-400">
          <span className="font-medium text-stone-500 dark:text-gray-400">优先级</span>
          {DAILY_PRIORITIES.map((entry) => (
            <span key={entry.key} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${entry.dotClass}`} />
              {entry.label}
            </span>
          ))}
          <span aria-hidden="true" className="h-3 w-px bg-stone-200 dark:bg-gray-700" />
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
            复盘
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