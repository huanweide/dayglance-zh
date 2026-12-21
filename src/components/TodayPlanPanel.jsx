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

  return (
    <section
      data-today-plan-panel
      data-plan-date={todayStr}
      aria-label="今日任务"
      className="mb-3 overflow-hidden rounded-xl border border-stone-200/90 bg-white shadow-sm dark:border-gray-700/80 dark:bg-gray-800/80"
    >
      <div className="flex items-center justify-between gap-2 px-3 pb-1.5 pt-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
            <ListTodo size={17} />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-5 text-stone-800 dark:text-gray-100">今日任务</h3>
            <p className="text-[11px] leading-4 text-stone-500 dark:text-gray-400">任务即计划 · 按优先级排好</p>
          </div>
        </div>
        {progress.total > 0 && (
          <span
            data-today-plan-progress
            aria-live="polite"
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ${progress.allDone ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-stone-100 text-stone-600 dark:bg-gray-700/70 dark:text-gray-300'}`}
          >
            完成 {progress.completed}/{progress.total}
          </span>
        )}
      </div>
      <div className="px-2.5 pb-2.5">
        <DailyTaskComposer variant="panel" dateStr={todayStr} onCreate={addDailyTask} />
        {groups.length === 0 ? (
          <p className="px-1 pb-1 pt-2 text-xs text-stone-500 dark:text-gray-400">今天还没有任务，写下一件小事开始吧。</p>
        ) : (
          <div data-today-plan-groups className="mt-2 space-y-2">
            {groups.map((group) => (
              <div key={group.key} data-today-priority-group={group.key} role="group" aria-label={group.fullName}>
                <div className="mb-0.5 flex items-center gap-1.5 px-1">
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${group.dotClass}`} />
                  <span className={`text-[11px] font-semibold ${group.accentTextClass}`}>{group.fullName}</span>
                  <span className="text-[10px] tabular-nums text-stone-400 dark:text-gray-500">{group.tasks.length}</span>
                </div>
                <div className="space-y-0.5">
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
                        className="flex min-h-10 items-center gap-2 rounded-lg px-1 py-0.5 transition-colors hover:bg-stone-50 dark:hover:bg-gray-700/35"
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          aria-label={`${done ? '标记为未完成' : '标记为已完成'}：${title}`}
                          data-daily-task-toggle={task.id}
                          onClick={(event) => { event.stopPropagation(); toggleComplete?.(task.id, false); }}
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1 active:scale-90 dark:focus-visible:ring-offset-gray-800 ${done ? 'border-blue-600 bg-blue-600 text-white' : meta.ringClass}`}
                        >
                          {done && <Check size={17} strokeWidth={3} aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          data-daily-task-priority={task.id}
                          data-priority-badge={meta.key}
                          aria-label={`优先级：${meta.fullName}。点击切换为${nextMeta.fullName}`}
                          title={`${meta.fullName} · 点击切换为${nextMeta.label}`}
                          onClick={(event) => { event.stopPropagation(); updateDailyTaskPriority?.(task.id, nextMeta.value); }}
                          className={`flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg border px-1.5 text-xs font-semibold transition-transform active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${meta.badgeClass} ${done ? 'opacity-65' : ''}`}
                        >
                          {meta.label}
                        </button>
                        {openTask ? (
                          <button
                            type="button"
                            data-daily-task-title={task.id}
                            title={`${title}（打开任务详情）`}
                            onClick={(event) => { event.stopPropagation(); openTask(task, false); }}
                            className={`min-w-0 flex-1 truncate rounded px-0.5 py-2 text-left text-sm leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${done ? 'text-stone-500 line-through dark:text-gray-400' : 'text-stone-800 dark:text-gray-100'}`}
                          >
                            {title}
                          </button>
                        ) : (
                          <span data-daily-task-title={task.id} className={`min-w-0 flex-1 truncate px-0.5 py-2 text-sm leading-5 ${done ? 'text-stone-500 line-through dark:text-gray-400' : 'text-stone-800 dark:text-gray-100'}`}>{title}</span>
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
