import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, NotebookPen, CalendarCheck2 } from 'lucide-react';

/**
 * 内嵌在「当天面板」里的计划 / 复盘编辑器。
 * 输入后自动保存（停顿 0.9 秒或失焦），点圆点/顶部按钮只是把这里的内容点亮。
 */
function MarkCard({ kind, initialText, onSave, isLit, inputRef }) {
  const { t } = useTranslation();
  const isPlan = kind === 'plan';
  const [draft, setDraft] = useState(initialText || '');
  const [dirty, setDirty] = useState(false);
  const accentText = isPlan ? 'text-amber-700 dark:text-amber-400' : 'text-rose-700 dark:text-rose-400';
  const border = isPlan
    ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900/50 dark:bg-amber-900/10'
    : 'border-rose-200 bg-rose-50/60 dark:border-rose-900/50 dark:bg-rose-900/10';
  const dot = isPlan ? 'bg-amber-400' : 'bg-rose-500';
  const placeholder = isPlan
    ? t('dayMark.planPlaceholder', '今天打算做什么？例如：复习大物、跑 3 公里')
    : t('dayMark.reviewPlaceholder', '今天做得怎么样？哪里卡住了、明天怎么改？');

  const commit = useCallback(() => {
    onSave?.(kind, draft);
    setDirty(false);
  }, [onSave, kind, draft]);

  useEffect(() => {
    if (!dirty) return undefined;
    const timer = setTimeout(commit, 900);
    return () => clearTimeout(timer);
  }, [dirty, commit]);

  const saved = !!initialText;

  return (
    <section
      data-day-plan-card={kind}
      data-day-plan-saved={saved ? 'true' : 'false'}
      className={`rounded-lg border p-2 ${border}`}
    >
      <header className="flex items-center gap-1.5">
        {isPlan ? <CalendarCheck2 size={13} className={accentText} /> : <NotebookPen size={13} className={accentText} />}
        <span className={`text-[11px] font-semibold ${accentText}`}>
          {isPlan ? t('dayMark.plan', '计划') : t('dayMark.review', '复盘')}
        </span>
        <span className={`h-1.5 w-1.5 rounded-full ${dot} ${saved ? '' : 'opacity-30'}`} aria-hidden="true" />
        <span className="ml-auto text-[10px] font-normal text-stone-500 dark:text-gray-400">
          {isLit ? (
            <span className="inline-flex items-center gap-0.5 font-medium text-emerald-600 dark:text-emerald-400">
              <Check size={11} /> {t('dayMark.lit', '已点亮')}
            </span>
          ) : dirty ? (
            t('dayMark.unsaved', '未保存')
          ) : saved ? (
            t('dayMark.saved', '已保存')
          ) : (
            t('dayMark.empty', '写几个字')
          )}
        </span>
      </header>
      <textarea
        ref={inputRef}
        data-day-plan-input={kind}
        value={draft}
        onChange={(event) => { setDraft(event.target.value); setDirty(true); }}
        onBlur={() => { if (dirty) commit(); }}
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); commit(); }
        }}
        placeholder={placeholder}
        rows={2}
        className="mt-1.5 w-full resize-none rounded-md border border-stone-200 bg-white px-2 py-1.5 text-xs leading-5 text-stone-700 outline-none placeholder:text-stone-400 focus:border-blue-400 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
      />
      {dirty && (
        <div className="mt-1 flex justify-end">
          <button
            type="button"
            data-day-plan-save={kind}
            onClick={commit}
            className="rounded-md bg-stone-700 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-stone-800 dark:bg-gray-600 dark:hover:bg-gray-500"
          >
            {t('common.save', '保存')}
          </button>
        </div>
      )}
    </section>
  );
}

export default function DayPlanReviewPanel({ dateStr, planText = '', reviewText = '', onSave, focusRequest = null, lit = null }) {
  const planRef = useRef(null);
  const reviewRef = useRef(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (!focusRequest) return;
    const ref = focusRequest.kind === 'review' ? reviewRef : planRef;
    ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    ref.current?.focus();
  }, [focusRequest]);

  const isLit = (kind) => !!lit && lit.dateStr === dateStr && lit.kind === kind;

  return (
    <div data-day-plan-review-panel={dateStr} className="space-y-1.5 px-3 pt-2">
      <p className="text-[10px] text-stone-400 dark:text-gray-500">
        {t('dayMark.hint', '写在这里，月历上的红黄点会自动点亮')}
      </p>
      <MarkCard
        key={`plan-${dateStr}`}
        kind="plan"
        initialText={planText}
        onSave={onSave}
        isLit={isLit('plan')}
        inputRef={planRef}
      />
      <MarkCard
        key={`review-${dateStr}`}
        kind="review"
        initialText={reviewText}
        onSave={onSave}
        isLit={isLit('review')}
        inputRef={reviewRef}
      />
    </div>
  );
}
