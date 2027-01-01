import Tomato from '../Tomato.jsx';
import React, { useEffect, useRef, useState } from 'react';
import TasksOverviewPanel from './TasksOverviewPanel.jsx';
import { useTranslation } from 'react-i18next';
import { CalendarRange, LayoutGrid, NotebookPen, Rows3 } from 'lucide-react';
import PlannerCalendar, { PlannerYearCalendar } from './PlannerCalendar.jsx';
import { DayReviewPanel } from './DayPlanReviewPanel.jsx';
import { getDayMarkText, readAllDayMarks, setDayMark, shouldCelebrate, writeDayMarks } from '../../utils/dayMarks.js';
import { playMarkChime } from '../../utils/chime.js';
import MonthDaySheet from './MonthDaySheet.jsx';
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
    canShowViewCycler, borderClass, cardBg,
    isMobile, isTablet,
    plannerCalendarMode: sharedMode = 'month', setPlannerCalendarMode: setSharedMode,
  } = useDayPlannerCtx();
  const itemsForDate = useMonthItemsForDate();
  const selectedStr = dateToString(selectedDate);
  const selected = monthOf(selectedStr);
  // 桌面与可显示视图切换器的设备把复盘放在月历下方；只有手机/平板才用底部明细 sheet。
  // 添加任务始终在日期格内完成，不依赖这套布局，也不触发 sheet。
  const docked = (!isMobile && !isTablet) || !!canShowViewCycler;
  const [sheetDate, setSheetDate] = useState(null);
  const mode = sharedMode;
  const setMode = (next) => setSharedMode?.(next);
  const year = selected.year;

  // 每日任务（也就是计划）由月历格直接写入统一 tasks；这里只保存自由的复盘文字，红点随之点亮。
  const [marks, setMarks] = useState(readAllDayMarks);
  useEffect(()=>{
    const refresh=()=>setMarks(readAllDayMarks())
    window.addEventListener('daymarks:change',refresh)
    window.addEventListener('storage',refresh)
    return ()=>{window.removeEventListener('daymarks:change',refresh);window.removeEventListener('storage',refresh)}
  },[])
  const [focusRequest, setFocusRequest] = useState(null);
  const [lit, setLit] = useState(null);
  const [showTasksPanel, setShowTasksPanel] = useState(false);
  const litTimerRef = useRef(null);
  const saveMark = (dateStr, kind, text) => {
    const prevText = getDayMarkText(marks[kind], dateStr);
    const next = setDayMark(readAllDayMarks()[kind], dateStr, text);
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
        {showTasksPanel && <TasksOverviewPanel onClose={() => setShowTasksPanel(false)} />}
        <div className="flex items-center gap-1 rounded-xl bg-[#fff0e7] p-0.5 dark:bg-[#442b28]">
          <Tomato size={24} className="hidden sm:block"/>
          <button
            type="button"
            onClick={() => setMode('month')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors ${mode === 'month' ? 'bg-white font-medium text-[#b83225] shadow-sm dark:bg-[#603530] dark:text-[#ffb6a2]' : 'text-stone-500 hover:text-stone-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
          >
            <CalendarRange size={13} /> {t('plannerCalendar.month', '月')}
          </button>
          <button
            type="button"
            onClick={() => setMode('year')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-xs transition-colors ${mode === 'year' ? 'bg-white font-medium text-[#b83225] shadow-sm dark:bg-[#603530] dark:text-[#ffb6a2]' : 'text-stone-500 hover:text-stone-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
          >
            <LayoutGrid size={13} /> {t('plannerCalendar.year', '年')}
          </button>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowTasksPanel(true)}
            className="flex items-center gap-1 rounded-md border border-stone-200 bg-white/90 px-2 py-1 text-[11px] text-stone-600 shadow-sm hover:bg-stone-50 dark:border-gray-600 dark:bg-gray-800/95 dark:text-gray-300"
          >
            所有任务
          </button>
          {mode === 'year' && (
            <>
              <button type="button" onClick={() => changeDate?.(-1)} className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 dark:hover:bg-gray-700" aria-label={t('plannerCalendar.previousYear', '上一年')}>‹</button>
              <span className="min-w-12 text-center text-xs font-semibold tabular-nums text-stone-700 dark:text-gray-200">{year}</span>
              <button type="button" onClick={() => changeDate?.(1)} className="rounded px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 dark:hover:bg-gray-700" aria-label={t('plannerCalendar.nextYear', '下一年')}>›</button>
            </>
          )}
          {mode === 'month' && (
            <>
              {!docked && (
                <button
                  type="button"
                  data-workspace-add-review
                  onClick={() => openMarkEditor(selectedStr, 'review')}
                  aria-label={t('dayMark.writeReview', '写这天的复盘')}
                  className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20"
                  title={t('dayMark.writeReview', '写这天的复盘')}
                >
                  <NotebookPen size={13} />
                  {!compact && t('dayMark.review', '复盘')}
                </button>
              )}
            </>
          )}
          {!compact && (
            <button type="button" onClick={() => changeClassic(true)} className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-stone-500 hover:bg-stone-100 dark:text-gray-400 dark:hover:bg-gray-700" title={t('plannerCalendar.classicHint', '保留原版紧凑时间轴月历')}>
              <Rows3 size={14} /> {t('plannerCalendar.useClassic', '经典')}
            </button>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 min-w-0 flex-1">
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
          <section
            data-planner-day-band={selectedStr}
            className={`shrink-0 border-t bg-stone-50/75 py-3 pl-4 pr-24 dark:bg-gray-900/45 ${borderClass}`}
          >
            <DayReviewPanel
              key={selectedStr}
              dateStr={selectedStr}
              reviewText={getDayMarkText(marks.review, selectedStr)}
              onSave={(kind, text) => saveMark(selectedStr, kind, text)}
              focusRequest={focusRequest}
              lit={lit}
            />
          </section>
        )}
      </div>

      {mode === 'month' && !docked && sheetDate && (
        <MonthDaySheet
          date={sheetDate}
          onNavigate={selectDay}
          onClose={() => setSheetDate(null)}
          aboveContent={(
            <DayReviewPanel
              key={sheetDate}
              dateStr={sheetDate}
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
