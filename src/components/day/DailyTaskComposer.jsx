import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, Plus, X } from 'lucide-react';
import { DAILY_PRIORITIES, DEFAULT_DAILY_PRIORITY, dailyPriorityMeta } from '../../utils/dailyTaskPlan.js';

/**
 * 内联快速录入：名称 + 高/中/低三档，不打开弹窗。
 * variant="cell" 嵌在月历格内；variant="panel" 嵌在 Today 面板里。
 * 优先级始终以红／黄／绿小圆点标识；窄格只留圆点，完整名称由 aria-label 提供。
 */
export default function DailyTaskComposer({ dateStr, onCreate, variant = 'cell', onCancel, autoFocus: autoFocusProp }) {
  const compact = variant === 'cell';
  const inline = variant === 'inline';
  const autoFocus = autoFocusProp ?? compact;
  const formRef = useRef(null);
  const inputRef = useRef(null);
  const inputId = useId();
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState(DEFAULT_DAILY_PRIORITY);
  const [feedback, setFeedback] = useState(null);
  const canSubmit = title.trim().length > 0;

  // Adding a task grows the row above the composer. Keep the complete editor in view: focusing
  // only the input is not enough because its priority/submit buttons sit below it. `nearest`
  // scrolls only the calendar viewport when needed and never opens or moves a dialog.
  useLayoutEffect(() => {
    const reveal = () => {
      const node = formRef.current;
      if (node && typeof node.scrollIntoView === 'function') {
        node.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    reveal();
    // One deferred pass covers the browser's own autofocus scroll and mobile visual viewport settle.
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(reveal) : null;
    return () => { if (raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf); };
  }, [feedback]);

  const changeTitle = (event) => {
    setTitle(event.target.value);
    if (feedback) setFeedback(null);
  };

  const submit = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canSubmit) return;
    let task = null;
    try {
      task = onCreate?.({ title: title.trim(), date: dateStr, priority });
    } catch {
      task = null;
    }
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
      ref={formRef}
      data-daily-task-composer={variant}
      data-task-date={dateStr}
      onSubmit={submit}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={handleKeyDown}
      className={`border ${compact
        ? 'mt-1.5 rounded-lg border-stone-200/80 bg-stone-50 p-1 dark:border-gray-600/70 dark:bg-gray-900'
        : 'rounded-xl border-stone-200 bg-stone-50 p-2 dark:border-gray-700 dark:bg-gray-900'}`}
    >
      <label htmlFor={inputId} className="sr-only">任务名称</label>
      <div className={`flex items-center rounded-lg border border-stone-200/90 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)] transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/25 dark:border-gray-700 dark:bg-gray-800 ${compact ? 'rounded-md' : ''}`}>
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          value={title}
          onChange={changeTitle}
          autoFocus={autoFocus}
          autoComplete="off"
          maxLength={120}
          placeholder={compact ? '＋ 任务…' : inline ? '写下这一天要做的一件事…' : '写下今天要做的一件事…'}
          data-daily-task-title
          className={`min-w-0 flex-1 bg-transparent text-stone-800 outline-none placeholder:text-stone-500 dark:text-gray-100 dark:placeholder:text-gray-400 ${compact ? 'h-7 px-1.5 text-[11px] sm:h-6 sm:px-1.5 sm:text-[10px]' : 'h-10 px-3 text-[13px]'}`}
        />
      </div>
      <div className={compact ? 'mt-1 flex flex-wrap items-center gap-1 sm:mt-1.5 sm:flex-nowrap sm:gap-1.5' : 'mt-2 flex items-center gap-1.5'}>
        <div role="group" aria-label={`任务优先级 · ${dateStr}`} className={`flex min-w-0 items-center gap-0.5 rounded-lg bg-stone-200/45 p-0.5 dark:bg-gray-800/80 ${compact ? 'w-full sm:w-auto sm:flex-1' : 'flex-1'}`}>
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
                className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-md font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/70 ${compact ? 'h-7 px-0 text-[10px] sm:h-6 sm:px-1 sm:text-[10px]' : 'h-8 px-1.5 text-[11px]'} ${active ? 'bg-white font-semibold text-stone-800 shadow-sm ring-1 ring-stone-200/70 dark:bg-gray-700 dark:text-gray-100 dark:ring-gray-600' : 'text-stone-500 hover:bg-white/60 hover:text-stone-800 dark:text-gray-400 dark:hover:bg-gray-700/50 dark:hover:text-gray-200'}`}
              >
                <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${entry.dotClass} ${active ? '' : 'opacity-75'}`} />
                <span className={compact ? 'hidden sm:inline' : ''}>{entry.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="submit"
          disabled={!canSubmit}
          data-daily-task-submit
          aria-label={`在 ${dateStr} 创建任务`}
          className={`flex shrink-0 items-center justify-center gap-1 rounded-lg bg-blue-600 font-semibold text-white shadow-sm shadow-blue-600/15 transition-colors duration-150 hover:bg-blue-700 active:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-500 disabled:shadow-none dark:disabled:bg-gray-700 dark:disabled:text-gray-400 dark:focus-visible:ring-offset-gray-900 ${compact ? 'h-7 flex-1 px-1.5 text-[10px] sm:h-6 sm:flex-none sm:px-2' : 'h-8 px-3 text-xs'}`}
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
            className={`flex shrink-0 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-200/70 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200 ${compact ? 'h-7 w-7 sm:h-6 sm:w-6' : 'h-8 w-8'}`}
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
          className={`flex items-center gap-1.5 pl-1 font-medium ${compact ? 'mt-1.5 text-[10px] leading-tight sm:mt-1 sm:text-[9px]' : 'mt-2 text-[11px]'} ${feedback.error ? 'text-red-700 dark:text-red-300' : 'text-emerald-700 dark:text-emerald-300'}`}
        >
          {!feedback.error && <Check size={compact ? 11 : 12} strokeWidth={2.5} aria-hidden="true" />}
          <span>{feedback.message}</span>
        </p>
      )}
    </form>
  );
}