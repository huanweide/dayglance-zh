import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, NotebookPen } from 'lucide-react';

/**
 * 每天的复盘仍是自由的文字记录（独立于任务清单）。
 * 计划已经统一为月历里的任务，所以这里只保留「复盘」，不再维护第二份计划文本。
 * 输入后停顿 0.9 秒、失焦或 Ctrl/Cmd+Enter 自动保存；红点随保存点亮。
 */
export function DayReviewPanel({ dateStr, reviewText = '', onSave, focusRequest = null, lit = null }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(reviewText || '');
  const [dirty, setDirty] = useState(false);
  const reviewRef = useRef(null);
  const saved = !!reviewText;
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
      className={`flex min-w-0 flex-1 flex-col gap-2 rounded-xl border px-3 py-2.5 transition-shadow sm:flex-row sm:items-center ${
        isLit ? 'border-rose-400 shadow-sm shadow-rose-500/10 dark:border-rose-500/70' : 'border-rose-200 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-900/10'
      }`}
    >
      <div className="flex shrink-0 items-center gap-2 sm:w-48">
        <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isLit ? 'bg-rose-500 text-white' : 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'}`}>
          <NotebookPen size={16} />
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-rose-700 dark:text-rose-300">{t('dayMark.review', '复盘')}</span>
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full bg-rose-500 ${saved ? '' : 'opacity-30'}`} />
            <span data-day-review-status className="text-[10px] font-normal text-stone-500 dark:text-gray-400">
              {isLit ? (
                <span className="inline-flex items-center gap-0.5 font-medium text-emerald-600 dark:text-emerald-400"><Check size={11} aria-hidden="true" /> {t('dayMark.lit', '已点亮')}</span>
              ) : dirty ? t('dayMark.unsaved', '未保存') : saved ? t('dayMark.saved', '已保存') : t('dayMark.empty', '写几个字')}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-stone-500 dark:text-gray-400">{dayLabel} · 留一点记录，明天更从容</p>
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
          placeholder={t('dayMark.reviewPlaceholder', '今天做得怎么样？哪里卡住了、明天怎么改？')}
          rows={2}
          className="block min-h-11 w-full resize-none rounded-lg border border-rose-200/90 bg-white px-2.5 py-1.5 text-xs leading-5 text-stone-700 outline-none transition placeholder:text-stone-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-400/20 dark:border-rose-900/70 dark:bg-gray-900 dark:text-gray-200 dark:placeholder:text-gray-500"
        />
        {dirty && (
          <div className="mt-1 flex justify-end">
            <button type="button" data-day-plan-save="review" data-day-review-save={dateStr} onClick={commit} className="rounded-md bg-rose-600 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400">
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
