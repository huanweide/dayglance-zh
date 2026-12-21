import React, { useId, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { DAILY_PRIORITIES, DEFAULT_DAILY_PRIORITY, dailyPriorityMeta } from '../../utils/dailyTaskPlan.js';

/**
 * 内联快速录入：名称 + 高/中/低三档，不打开弹窗。
 * variant="cell" 嵌在月历格内；variant="panel" 嵌在 Today 面板里。
 */
export default function DailyTaskComposer({ dateStr, onCreate, variant = 'cell', onCancel, autoFocus: autoFocusProp }) {
  const compact = variant === 'cell';
  const autoFocus = autoFocusProp ?? compact;
  const inputRef = useRef(null);
  const inputId = useId();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(DEFAULT_DAILY_PRIORITY);
  const [feedback, setFeedback] = useState(null);
  const canSubmit = title.trim().length > 0;

  const changeTitle = (event) => {
    setTitle(event.target.value);
    if (feedback) setFeedback(null);
  };

  const submit = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canSubmit) return;
    const task = onCreate?.({ title: title.trim(), date: dateStr, priority });
    if (!task) {
      setFeedback({ error: true, message: '没有创建成功，请再试一次' });
      return;
    }
    const meta = dailyPriorityMeta(task.priority);
    setTitle('');
    setFeedback({ error: false, taskId: task.id, message: `已创建 · ${compact ? meta.label : meta.fullName}` });
    inputRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (onCancel) onCancel();
      else { setTitle(''); setFeedback(null); }
    }
  };

  return (
    <form
      data-daily-task-composer={variant}
      data-task-date={dateStr}
      onSubmit={submit}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={handleKeyDown}
      className={`rounded-lg border border-stone-200/90 bg-stone-50/90 shadow-sm dark:border-gray-600/80 dark:bg-gray-900/70 ${compact ? 'mt-1 p-1' : 'p-2.5'}`}
    >
      <label htmlFor={inputId} className="sr-only">任务名称</label>
      <div className={`flex items-center rounded-md border bg-white transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/30 dark:bg-gray-800 ${compact ? 'border-stone-200/80 dark:border-gray-600' : 'border-stone-200 dark:border-gray-600'}`}>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          value={title}
          onChange={changeTitle}
          autoFocus={autoFocus}
          autoComplete="off"
          maxLength={120}
          placeholder={compact ? '＋ 任务…' : '写下今天要做的一件事…'}
          data-daily-task-title
          className={`min-w-0 flex-1 bg-transparent text-stone-800 outline-none placeholder:text-stone-400 dark:text-gray-100 dark:placeholder:text-gray-500 ${compact ? 'h-7 px-1.5 text-[11px] sm:h-6 sm:text-[10px]' : 'h-10 px-3 text-sm'}`}
        />
      </div>
      <div className={compact ? 'mt-1.5 flex flex-wrap items-center gap-1 sm:mt-1 sm:flex-nowrap' : 'mt-2 flex items-center gap-1'}>
        <div role="group" aria-label={`任务优先级 · ${dateStr}`} className={compact ? 'flex min-w-0 w-full items-center gap-0.5 sm:w-auto sm:flex-1 sm:gap-1' : 'flex min-w-0 flex-1 items-center gap-1'}>
          {DAILY_PRIORITIES.map((entry) => {
            const active = priority === entry.value;
            return (
              <button
                key={entry.key}
                type="button"
                data-priority-option={entry.key}
                aria-pressed={active}
                aria-label={`${entry.fullName}${active ? '，已选择' : ''}`}
                title={entry.fullName}
                onClick={(event) => {
                  event.stopPropagation();
                  setPriority(entry.value);
                  inputRef.current?.focus();
                }}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-md border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${compact ? 'h-7 px-0.5 text-[11px] sm:h-6 sm:text-[10px]' : 'h-8 px-1.5 text-xs'} ${active ? entry.badgeClass + ' shadow-sm' : 'border-stone-200/80 text-stone-500 hover:bg-stone-200/70 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700/70'}`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${compact ? 'hidden sm:block' : ''} ${entry.dotClass}`} />
                <span>{entry.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="submit"
          disabled={!canSubmit}
          data-daily-task-submit
          aria-label={`在 ${dateStr} 创建任务`}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-md bg-blue-600 font-medium text-white shadow-sm transition-colors hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:cursor-not-allowed disabled:opacity-40 ${compact ? 'h-7 flex-1 px-1 text-[10px] sm:h-6 sm:flex-none sm:px-1.5' : 'h-8 px-3 text-xs'}`}
        >
          <Plus size={compact ? 11 : 13} aria-hidden="true" /><span className={compact ? 'sr-only sm:not-sr-only' : ''}>{compact ? '加' : '添加'}</span>
        </button>
        {onCancel && (
          <button
            type="button"
            data-daily-task-cancel
            aria-label="关闭录入"
            title="关闭（Esc）"
            onClick={(event) => { event.stopPropagation(); onCancel(); }}
            className={`flex shrink-0 items-center justify-center rounded-md text-stone-400 transition-colors hover:bg-stone-200/70 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200 ${compact ? 'h-7 w-7 sm:h-6 sm:w-5' : 'h-8 w-8'}`}
          >
            <X size={compact ? 13 : 15} aria-hidden="true" />
          </button>
        )}
      </div>
      {feedback && (
        <p
          role={feedback.error ? 'alert' : 'status'}
          data-daily-task-feedback={feedback.error ? 'error' : 'created'}
          data-created-task-id={feedback.taskId}
          className={`flex items-center gap-1 font-medium ${compact ? 'mt-1 text-[10px] leading-tight sm:text-[9px]' : 'mt-1.5 text-xs'} ${feedback.error ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}
        >
          {!feedback.error && <Check size={compact ? 10 : 12} aria-hidden="true" />}
          <span>{feedback.message}</span>
        </p>
      )}
    </form>
  );
}
