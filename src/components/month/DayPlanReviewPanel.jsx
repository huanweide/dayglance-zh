import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, NotebookPen } from 'lucide-react';

/**
 * 每天的复盘仍是自由的文字记录（独立于任务清单）。
 * 计划已经统一为月历里的任务，所以这里只保留「复盘」，不再维护第二份计划文本。
 * 输入后停顿 0.9 秒、失焦或 Ctrl/Cmd+Enter 自动保存；红点随保存点亮。
 * 视觉上以中性纸面承载文字，只用玫瑰色小面积标记复盘身份与状态。
 */
export function DayReviewPanel({ dateStr, reviewText = '', onSave, focusRequest = null, lit = null }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(reviewText || '');
  const [dirty, setDirty] = useState(false);
  const reviewRef = useRef(null);
  const saved = !!reviewText;
  useEffect(()=>{if(!dirty)setDraft(reviewText||'')},[dateStr,reviewText,dirty]);
  const isLit = !!lit && lit.dateStr === dateStr && lit.kind === 'review';

  const commit = useCallback(() => {
    onSave?.('review', draft);
    setDirty(false);
  }, [onSave, draft]);

  useEffect(() => {
    if (!dirty) return undefined;
    const timer = setTimeout(commit, 900);
    return () => clearTimeout(timer);
  }, [dirty, commit]);

  useEffect(() => {
    if (!focusRequest || focusRequest.kind === 'plan') return;
    reviewRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    reviewRef.current?.focus();
  }, [focusRequest]);

  const dayLabel = (() => {
    try {
      return new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(`${dateStr}T12:00:00`));
    } catch { return dateStr; }
  })();

  return (
    <section
      data-day-review-panel={dateStr}
      data-day-plan-card="review"
      data-day-plan-saved={saved ? 'true' : 'false'}
      aria-label={`${dayLabel} 每日复盘`}
      className={`flex min-w-0 flex-1 flex-col gap-2.5 rounded-2xl border px-4 py-3 transition-shadow sm:flex-row sm:items-center ${
        isLit
          ? 'border-emerald-300 bg-white shadow-[0_8px_24px_-18px_rgba(225,29,72,0.45)] dark:border-emerald-500/60 dark:bg-gray-800 dark:shadow-[0_12px_30px_-22px_rgba(244,63,94,0.45)]'
          : 'border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.03)] dark:border-gray-700/70 dark:bg-gray-800 dark:shadow-none'
      }`}
    >
      <div className="flex shrink-0 items-center gap-3 sm:w-56">
        <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${isLit ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/25' : 'bg-emerald-50 text-emerald-600 ring-1 ring-inset ring-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/15'}`}>
          <NotebookPen size={17} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-semibold leading-4 text-stone-800 dark:text-gray-100">{t('dayMark.review', '复盘')}</span>
            <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 transition-opacity ${saved ? '' : 'opacity-30'}`} />
            <span data-day-review-status className={`text-[10px] font-medium leading-4 ${isLit ? 'text-emerald-600 dark:text-emerald-400' : dirty ? 'text-emerald-600 dark:text-emerald-300' : 'font-normal text-stone-500 dark:text-gray-400'}`}>
              {isLit ? (
                <span className="inline-flex items-center gap-0.5 font-medium text-emerald-600 dark:text-emerald-400"><Check size={11} aria-hidden="true" /> {t('dayMark.lit', '已点亮')}</span>
              ) : dirty ? t('dayMark.unsaved', '未保存') : saved ? t('dayMark.saved', '已保存') : '随笔'}
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] leading-4 text-stone-500 dark:text-gray-400">{dayLabel}</p>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <label htmlFor={`daily-review-${dateStr}`} className="sr-only">每日复盘内容</label>
        <textarea
          id={`daily-review-${dateStr}`}
          ref={reviewRef}
          data-day-plan-input="review"
          data-day-review-input={dateStr}
          value={draft}
          onChange={(event) => { setDraft(event.target.value); setDirty(true); }}
          onBlur={() => { if (dirty) commit(); }}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); commit(); }
          }}
          placeholder="记录今天的收获、得失或随笔…"
          rows={3}
          className="block min-h-11 w-full resize-none rounded-xl border border-stone-200/80 bg-stone-50/70 px-3 py-2 text-xs leading-5 text-stone-700 outline-none transition-colors duration-150 placeholder:text-stone-500 hover:border-stone-300/80 focus:border-emerald-400 focus:bg-white focus:ring-2 focus:ring-emerald-400/15 dark:border-gray-700/80 dark:bg-gray-900/55 dark:text-gray-200 dark:placeholder:text-gray-400 dark:hover:border-gray-600 dark:focus:border-emerald-400/80 dark:focus:bg-gray-900"
        />
        {dirty && (
          <div className="mt-1.5 flex justify-end">
            <button type="button" data-day-plan-save="review" data-day-review-save={dateStr} onClick={commit} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-1 dark:hover:bg-emerald-500">
              {t('common.save', '保存')}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// 旧名称保留为别名，旧引用仍可渲染（现在也仅渲染复盘）。
export default DayReviewPanel;
