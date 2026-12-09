import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarRange, LayoutGrid, NotebookPen, Plus, Rows3 } from 'lucide-react';
import PlannerCalendar, { PlannerYearCalendar } from './PlannerCalendar.jsx';
import DayPlanReviewPanel from './DayPlanReviewPanel.jsx';
import { getDayMarkText, readAllDayMarks, setDayMark, shouldCelebrate, writeDayMarks } from '../../utils/dayMarks.js';
import { playMarkChime } from '../../utils/chime.js';
import MonthDaySheet from './MonthDaySheet.jsx';
import SchedView from '../sched/SchedView.jsx';
import DayHeaderCell from '../DayHeader.jsx';
import { useDayPlannerCtx } from '../../context/DayPlannerContext.jsx';
import { dateToString } from '../../utils/taskUtils.js';
import { monthOf } from '../../utils/monthGrid.js';
import { monthViewRangeFor, useMonthItemsForDate } from './MonthView.jsx';

const MONTH_MODE_KEY = 'day-planner-month-classic';

/** 桌面与手机共用的月历偏好，只存本机，不进入同步数据。 */
export function readClassicMonth() {
  try { return localStorage.getItem(MONTH_MODE_KEY) === '1'; } catch { return false; }
}
export function writeClassicMonth(value) {
  try { localStorage.setItem(MONTH_MODE_KEY, value ? '1' : '0'); } catch { /* 隐私模式下仅本次会话有效 */ }
}

/**
 * 月历工作区：清晰月历 / 年总览 / 经典月历。
 * 顶部日期导航仍由 App 的 selectedDate 驱动；年视图内部切换年份只改本地浏览状态。
 */
export default function PlannerMonthWorkspace({ classic, onClassicChange, classicView = null, compact = false }) {
  const { t } = useTranslation();
  const {
    selectedDate, goToDate, changeDate, weekStartDay, setMonthViewRange,
    canShowViewCycler, borderClass, cardBg, openNewAllDayTask,
    isMobile, isTablet,
    plannerCalendarMode: sharedMode = 'month', setPlannerCalendarMode: setSharedMode,
  } = useDayPlannerCtx();
  const itemsForDate = useMonthItemsForDate();
  const selectedStr = dateToString(selectedDate);
  const selected = monthOf(selectedStr);
  // 桌面固定用右侧当天面板；只有手机/平板才走底部当天清单。
  // 否则 1500px 宽的笔记本会落进底部 sheet，盖住月历，看着像「点了没反应」。
  const docked = (!isMobile && !isTablet) || !!canShowViewCycler;
  const [sheetDate, setSheetDate] = useState(null);
  const mode = sharedMode;
  const setMode = (next) => setSharedMode?.(next);
  const year = selected.year;

  // 每日计划/复盘：内容写在这个界面内部的当天面板里，红黄点只是联动标识。
  const [marks, setMarks] = useState(readAllDayMarks);
  const [focusRequest, setFocusRequest] = useState(null);
  const [lit, setLit] = useState(null);
  const litTimerRef = useRef(null);
  const saveMark = (dateStr, kind, text) => {
    const prevText = getDayMarkText(marks[kind], dateStr);
    const next = setDayMark(marks[kind], dateStr, text);
    setMarks((prev) => ({ ...prev, [kind]: next }));
    writeDayMarks(kind, next);
    if (shouldCelebrate(prevText, text)) {
      playMarkChime(kind);
      setLit({ dateStr, kind });
      clearTimeout(litTimerRef.current);
      litTimerRef.current = setTimeout(() => setLit(null), 900);
    }
  };
  const openMarkEditor = (dateStr, kind) => {
    goToDate?.(dateStr);
    if (!docked) setSheetDate(dateStr);
    setFocusRequest({ kind, token: Date.now() });
  };
  useEffect(() => () => clearTimeout(litTimerRef.current), []);

  const initialModeRef = React.useRef(sharedMode);
  useEffect(() => {
    if (initialModeRef.current === 'year') setSharedMode?.('month');
    // 只在工作区挂载时执行一次，之后的年月切换由按钮驱动。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!setMonthViewRange || mode === 'year') return undefined;
    setMonthViewRange(monthViewRangeFor(selected.year, selected.month, weekStartDay));
    return () => setMonthViewRange(null);
  }, [selected.year, selected.month, weekStartDay, setMonthViewRange, mode]);

  useEffect(() => { if (docked) setSheetDate(null); }, [docked]);

  const selectDay = (dateStr) => {
    goToDate?.(dateStr);
    setMode('month');
    if (!docked) setSheetDate(dateStr);
  };

  const changeClassic = (value) => {
    if (value && mode === 'year') setSharedMode?.('month');
    onClassicChange(value);
  };

  if (classic) {
    // 经典组件由外层保留挂载与原有交互；这里只提供浮在右上角的返回入口。
    return (
      <div data-classic-month-shell className="relative flex h-full min-h-0 flex-1 flex-col">
        <div className="absolute right-2 top-1 z-30">
          <button
            type="button"
            onClick={() => changeClassic(false)}
            className="flex items-center gap-1 rounded-md border border-stone-200 bg-white/90 px-2 py-1 text-[11px] text-stone-600 shadow-sm hover:bg-stone-50 dark:border-gray-600 dark:bg-gray-800/95 dark:text-gray-300"
          >
            <LayoutGrid size={13} /> {t('plannerCalendar.clearMonth', '清晰月历')}
          </button>
        </div>
        {classicView}
      </div>
    );
  }

  return (
    <div data-planner-month-workspace className="flex min-h-0 flex-1 flex-col">
      <div className={`flex h-10 shrink-0 items-center justify-between border-b px-2.5 ${borderClass} ${cardBg}`}>
        <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-0.5 dark:bg-gray-900">
          <button
            type="button"
            onClick={() => setMode('month')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors ${mode === 'month' ? 'bg-white font-medium text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400' : 'text-stone-500 hover:text-stone-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
          >
            <CalendarRange size={13} /> {t('plannerCalendar.month', '月')}
          </button>
          <button
            type="button"
            onClick={() => setMode('year')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors ${mode === 'year' ? 'bg-white font-medium text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400' : 'text-stone-500 hover:text-stone-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
          >
            <LayoutGrid size={13} /> {t('plannerCalendar.year', '年')}
          </button>
        </div>
        <div className="flex items-center gap-1">
          {mode === 'year' && (
            <>
              <button type="button" onClick={() => changeDate?.(-1)} className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 dark:hover:bg-gray-700" aria-label={t('plannerCalendar.previousYear', '上一年')}>‹</button>
              <span className="min-w-12 text-center text-xs font-semibold tabular-nums text-stone-700 dark:text-gray-200">{year}</span>
              <button type="button" onClick={() => changeDate?.(1)} className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 dark:hover:bg-gray-700" aria-label={t('plannerCalendar.nextYear', '下一年')}>›</button>
            </>
          )}
          {mode === 'month' && (
            <>
              <button
                type="button"
                onClick={() => openNewAllDayTask?.(selectedStr, false)}
                aria-label={t('plannerCalendar.newTask', '新建任务')}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-900/20"
              >
                <Plus size={14} /> {!compact && t('plannerCalendar.newTask', '新建任务')}
              </button>
              <button
                type="button"
                data-workspace-add-plan
                onClick={() => openMarkEditor(selectedStr, 'plan')}
                aria-label={t('dayMark.writePlan', '写这天的计划')}
                className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-900/20"
                title={t('dayMark.writePlan', '写这天的计划')}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                {!compact && t('dayMark.plan', '计划')}
              </button>
              <button
                type="button"
                data-workspace-add-review
                onClick={() => openMarkEditor(selectedStr, 'review')}
                aria-label={t('dayMark.writeReview', '写这天的复盘')}
                className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20"
                title={t('dayMark.writeReview', '写这天的复盘')}
              >
                <NotebookPen size={13} />
                {!compact && t('dayMark.review', '复盘')}
              </button>
            </>
          )}
          {!compact && (
            <button type="button" onClick={() => changeClassic(true)} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 dark:text-gray-400 dark:hover:bg-gray-700" title={t('plannerCalendar.classicHint', '保留原版紧凑时间轴月历')}>
              <Rows3 size={14} /> {t('plannerCalendar.useClassic', '经典')}
            </button>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-row">
        <div className="min-w-0 flex-1">
          {mode === 'month' ? (
            <PlannerCalendar
              year={selected.year}
              month={selected.month}
              itemsForDate={itemsForDate}
              onSelectDay={selectDay}
              compact={compact}
              marks={marks}
              onEditMark={openMarkEditor}
              lit={lit}
            />
          ) : (
            <PlannerYearCalendar year={year} onPickMonth={(_, month, source) => {
              if (source !== 'day') {
                const next = new Date(year, month - 1, Math.min(selectedDate.getDate(), 28), 12);
                goToDate?.(dateToString(next));
              }
              setMode('month');
            }} />
          )}
        </div>
        {mode === 'month' && docked && (
          <aside data-planner-day-panel={selectedStr} className={`flex w-[360px] shrink-0 flex-col border-l bg-stone-50/60 dark:bg-gray-900/40 ${borderClass} xl:w-[420px]`}>
            <DayHeaderCell date={selectedDate} className={`shrink-0 border-b ${borderClass}`} />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <DayPlanReviewPanel
                key={selectedStr}
                dateStr={selectedStr}
                planText={getDayMarkText(marks.plan, selectedStr)}
                reviewText={getDayMarkText(marks.review, selectedStr)}
                onSave={(kind, text) => saveMark(selectedStr, kind, text)}
                focusRequest={focusRequest}
                lit={lit}
              />
              <div className="px-3 pt-2">
                <button
                  type="button"
                  onClick={() => openNewAllDayTask?.(selectedStr, false)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-blue-300 py-2 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-900/20"
                >
                  <Plus size={13} /> {t('plannerCalendar.addTaskForDay', '给这一天添加任务')}
                </button>
              </div>
              <SchedView dateRange={{ from: selectedStr, to: selectedStr }} embedded />
            </div>
          </aside>
        )}
      </div>

      {mode === 'month' && !docked && sheetDate && (
        <MonthDaySheet
          date={sheetDate}
          onNavigate={selectDay}
          onClose={() => setSheetDate(null)}
          aboveContent={(
            <DayPlanReviewPanel
              key={sheetDate}
              dateStr={sheetDate}
              planText={getDayMarkText(marks.plan, sheetDate)}
              reviewText={getDayMarkText(marks.review, sheetDate)}
              onSave={(kind, text) => saveMark(sheetDate, kind, text)}
              focusRequest={focusRequest}
              lit={lit}
            />
          )}
        />
      )}
    </div>
  );
}
