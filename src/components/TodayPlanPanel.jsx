import React from 'react';
import { Check, ListTodo } from 'lucide-react';
import { useDayPlannerCtx } from '../context/DayPlannerContext.jsx';
import { dateToString } from '../utils/taskUtils.js';
import {
  dailyPlanProgress,
  dailyPriorityMeta,
  groupDailyTasks,
  nextDailyPriority,
  tasksForDailyPlanDate,
} from '../utils/dailyTaskPlan.js';
import DailyTaskComposer from './day/DailyTaskComposer.jsx';

/**
 * Today 的轻量任务面板：桌面侧栏与手机「今天」共用。
 * 与月历读写同一份 tasks；勾选、改优先级都会立刻反映到对应日期格。
 * 视觉层级：日期与进度 → 快速录入 → 高/中/低任务；完成控件保持中性，优先级只用红／黄／绿 6px 圆点。
 */
export default function TodayPlanPanel({ tasks: tasksProp, dateStr, toggleComplete: toggleProp, addDailyTask: addProp, updateDailyTaskPriority: updateProp, openTask: openProp }) {
  const ctx = useDayPlannerCtx() || {};
  const allTasks = tasksProp ?? ctx.tasks ?? [];
  const todayStr = dateStr ?? ctx.getTodayStr?.() ?? dateToString(new Date());
  const toggleComplete = toggleProp ?? ctx.toggleComplete;
  const addDailyTask = addProp ?? ctx.addDailyTask;
  const updateDailyTaskPriority = updateProp ?? ctx.updateDailyTaskPriority;
  const openTask = openProp ?? ctx.openMobileEditTask;
  const list = tasksForDailyPlanDate(allTasks, todayStr);
  const groups = groupDailyTasks(list);
  const progress = dailyPlanProgress(list);
  const progressRatio = progress.total > 0 ? Math.max(0, Math.min(1, progress.completed / progress.total)) : 0;
  const dateLabel = (() => {
    try {
      return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }).format(new Date(`${todayStr}T12:00:00`));
    } catch { return todayStr; }
  })();

  return (
    <section
      data-today-plan-panel
      data-plan-date={todayStr}
      aria-label="今日任务"
      className="mb-4 overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04),0_10px_28px_-22px_rgba(28,25,23,0.28)] dark:border-gray-700/80 dark:bg-gray-800 dark:shadow-[0_16px_36px_-26px_rgba(0,0,0,0.9)]"
    >
      <div className="px-4 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 dark:bg-blue-500 dark:shadow-blue-950/40">
              <ListTodo size={18} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold leading-5 text-stone-900 dark:text-gray-50">今日任务</h3>
              <p className="mt-0.5 truncate text-[11px] leading-4 text-stone-500 dark:text-gray-400">{dateLabel} · 任务即计划</p>
            </div>
          </div>
          {progress.total > 0 && (
            <span
              data-today-plan-progress
              aria-live="polite"
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-4 tabular-nums ${progress.allDone ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200'}`}
            >
              完成 {progress.completed}/{progress.total}
            </span>
          )}
        </div>
        {progress.total > 0 && (
          <div
            role="progressbar"
            aria-label="今日任务完成进度"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.completed}
            data-today-plan-progress-bar
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-gray-700/70"
          >
            <div
              className={`h-full origin-left rounded-full transition-transform duration-300 ease-out motion-reduce:transition-none ${progress.allDone ? 'bg-emerald-500' : 'bg-blue-600 dark:bg-blue-400'}`}
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        )}
      </div>
      <div className="px-3 pb-3 pt-3">
        <DailyTaskComposer variant="panel" dateStr={todayStr} onCreate={addDailyTask} />
        {groups.length === 0 ? (
          <p className="flex items-center gap-2 px-1.5 pt-3 text-xs leading-5 text-stone-500 dark:text-gray-400">
            <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-stone-300 dark:bg-gray-600" />
            <span>今天还没有任务，写下一件小事开始吧。</span>
          </p>
        ) : (
          <div data-today-plan-groups className="mt-3.5 space-y-3">
            {groups.map((group) => (
              <div key={group.key} data-today-priority-group={group.key} role="group" aria-label={group.fullName}>
                <div className="mb-1 flex items-center gap-1.5 px-1.5">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${group.dotClass}`} />
                  <span className="text-[10px] font-semibold leading-4 text-stone-500 dark:text-gray-400">{group.fullName}</span>
                  <span className="ml-auto text-[10px] font-medium tabular-nums leading-4 text-stone-500 dark:text-gray-400">{group.tasks.length}</span>
                </div>
                <div className="space-y-1">
                  {group.tasks.map((task) => {
                    const done = Boolean(task.completed);
                    const meta = dailyPriorityMeta(task.priority);
                    const nextMeta = dailyPriorityMeta(nextDailyPriority(task.priority));
                    const title = task.title || '未命名任务';
                    return (
                      <div
                        key={task.id}
                        data-today-plan-task={task.id}
                        data-task-priority={meta.key}
                        className={`flex min-h-11 items-center gap-0.5 rounded-xl border px-1 py-0.5 transition-colors ${done ? 'border-transparent bg-stone-50/80 dark:bg-gray-900/25' : 'border-stone-200/70 bg-white hover:border-stone-300/80 hover:bg-stone-50/60 dark:border-gray-700/60 dark:bg-gray-900/20 dark:hover:border-gray-600 dark:hover:bg-gray-700/25'}`}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          aria-label={`${done ? '标记为未完成' : '标记为已完成'}：${title}`}
                          data-daily-task-toggle={task.id}
                          onClick={(event) => { event.stopPropagation(); toggleComplete?.(task.id, false); }}
                          className="group/tick flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-stone-100 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 dark:hover:bg-gray-700/60 dark:focus-visible:ring-offset-gray-800"
                        >
                          <span aria-hidden="true" className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border-[1.5px] transition-colors ${done ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-500' : 'border-stone-300 bg-white text-transparent group-hover/tick:border-blue-400 dark:border-gray-500 dark:bg-gray-800 dark:group-hover/tick:border-blue-400'}`}>
                            {done && <Check size={11} strokeWidth={3.2} aria-hidden="true" />}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-daily-task-priority={task.id}
                          data-priority-badge={meta.key}
                          aria-label={`优先级：${meta.fullName}。点击切换为${nextMeta.fullName}`}
                          title={`${meta.fullName} · 点击切换为${nextMeta.label}`}
                          onClick={(event) => { event.stopPropagation(); updateDailyTaskPriority?.(task.id, nextMeta.value); }}
                          className="flex h-8 shrink-0 items-center gap-1 rounded-lg px-1.5 text-[10px] font-semibold leading-none text-stone-500 transition-colors duration-150 hover:bg-stone-100 hover:text-stone-800 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-400 dark:hover:bg-gray-700/60 dark:hover:text-gray-100"
                        >
                          <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotClass}`} />
                          <span>{meta.label}</span>
                        </button>
                        {openTask ? (
                          <button
                            type="button"
                            data-daily-task-title={task.id}
                            title={`${title}（打开任务详情）`}
                            onClick={(event) => { event.stopPropagation(); openTask(task, false); }}
                            className={`min-w-0 flex-1 truncate rounded-md px-1 py-2 text-left text-[13px] leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${done ? 'text-stone-500 line-through decoration-stone-400/70 dark:text-gray-400 dark:decoration-gray-500' : 'font-medium text-stone-800 hover:text-blue-700 dark:text-gray-100 dark:hover:text-blue-300'}`}
                          >
                            {title}
                          </button>
                        ) : (
                          <span data-daily-task-title={task.id} className={`min-w-0 flex-1 truncate px-1 py-2 text-[13px] leading-5 ${done ? 'text-stone-500 line-through decoration-stone-400/70 dark:text-gray-400 dark:decoration-gray-500' : 'font-medium text-stone-800 dark:text-gray-100'}`}>{title}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}