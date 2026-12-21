import React, { useMemo, useState } from 'react';
import { Check, ListChecks, Trash2, X } from 'lucide-react';
import { useDayPlannerCtx } from '../../context/DayPlannerContext.jsx';
import { taskProgress } from '../../utils/taskProgress.js';

/**
 * 「所有任务」面板：一处看全部任务的名称、开始-结束时间、完成进度和状态。
 * 点一行就能就地改名字、改日期时间、删除；改动直接写回同一份 tasks，
 * 日历、编辑带、任务卡立刻跟着变，不存在第二份数据。
 */
const pad = (n) => String(n).padStart(2, '0');

const endOf = (task) => {
  if (!task.startTime) return '';
  const [h, m] = String(task.startTime).split(':').map(Number);
  if (!task.duration) return '';
  const endMin = (h || 0) * 60 + (m || 0) + Number(task.duration);
  return `${pad(Math.floor(endMin / 60) % 24)}:${pad(endMin % 60)}`;
};

const rangeOf = (task) => {
  if (!task.startTime) return '未安排';
  const [h, m] = String(task.startTime).split(':').map(Number);
  const start = `${pad(h || 0)}:${pad(m || 0)}`;
  const end = endOf(task);
  return end ? `${start} – ${end}` : start;
};

const durationFrom = (start, end) => {
  if (!start || !end) return 0;
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return diff;
};

export default function TasksOverviewPanel({ onClose }) {
  const {
    tasks = [], unscheduledTasks = [],
    setTasks, setUnscheduledTasks, toggleComplete,
    cardBg, textPrimary, textSecondary, borderClass, darkMode, hoverBg,
  } = useDayPlannerCtx();
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ title: '', date: '', start: '', end: '' });

  const rows = useMemo(() => {
    return [...(tasks || []), ...(unscheduledTasks || [])]
      .filter((task) => task && !task.isExample)
      .map((task) => {
        const p = taskProgress(task, new Date());
        return {
          id: task.id,
          title: task.title || '未命名任务',
          range: rangeOf(task),
          date: task.date || '',
          completed: !!task.completed,
          percent: p.total > 0 ? p.completionPct : 0,
          done: p.done,
          total: p.total,
        };
      })
      .filter((row) => (onlyOpen ? !row.completed : true))
      .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999')
        || a.range.localeCompare(b.range));
  }, [tasks, unscheduledTasks, onlyOpen]);

  const patchEverywhere = (id, patch) => {
    setTasks?.((prev) => (prev || []).map((t) => (t.id === id ? { ...t, ...patch } : t)));
    setUnscheduledTasks?.((prev) => (prev || []).map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const beginEdit = (row) => {
    const task = [...(tasks || []), ...(unscheduledTasks || [])].find((t) => t.id === row.id);
    if (!task) return;
    setEditingId(row.id);
    setDraft({
      title: task.title || '',
      date: task.date || '',
      start: task.startTime || '',
      end: endOf(task),
    });
  };

  const commitEdit = () => {
    if (!editingId) return;
    const title = draft.title.trim();
    const patch = {
      title: title || '未命名任务',
      date: draft.date || null,
      startTime: draft.start || null,
      duration: draft.start && draft.end ? durationFrom(draft.start, draft.end) : 0,
    };
    patchEverywhere(editingId, patch);
    setEditingId(null);
  };

  const removeTask = (id) => {
    if (!window.confirm('删除这个任务？删了就找不回来。')) return;
    setTasks?.((prev) => (prev || []).filter((t) => t.id !== id));
    setUnscheduledTasks?.((prev) => (prev || []).filter((t) => t.id !== id));
    if (editingId === id) setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/30" />
      <div
        className={`relative ${cardBg} rounded-2xl shadow-xl w-[min(760px,94vw)] max-h-[80vh] flex flex-col`}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label="所有任务"
      >
        <div className={`flex items-center gap-2 px-4 py-3 border-b ${borderClass}`}>
          <ListChecks size={18} className="text-blue-500" />
          <span className={`font-semibold ${textPrimary}`}>所有任务</span>
          <span className={`text-xs ${textSecondary}`}>共 {rows.length} 条 · 点一行可改名/改时间/删除</span>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => setOnlyOpen(false)} className={`text-xs px-2 py-1 rounded-lg ${!onlyOpen ? 'bg-blue-500 text-white' : `${hoverBg} ${textSecondary}`}`}>全部</button>
            <button type="button" onClick={() => setOnlyOpen(true)} className={`text-xs px-2 py-1 rounded-lg ${onlyOpen ? 'bg-blue-500 text-white' : `${hoverBg} ${textSecondary}`}`}>未完成</button>
            <button type="button" onClick={onClose} className={`p-1.5 rounded-lg ${hoverBg}`} aria-label="关闭"><X size={16} className={textSecondary} /></button>
          </div>
        </div>

        <div className="overflow-y-auto px-4 py-2">
          {rows.length === 0 && <p className={`py-8 text-center text-sm ${textSecondary}`}>没有符合条件的任务</p>}
          {rows.map((row) => (
            <div key={row.id} className={`border-b last:border-b-0 ${borderClass}`}>
              {editingId === row.id ? (
                <div className="flex flex-col gap-2 py-2">
                  <input
                    autoFocus
                    value={draft.title}
                    onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                    onKeyDown={(e) => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditingId(null); }}
                    placeholder="任务名字"
                    className={`w-full rounded-lg border px-2 py-1 text-sm ${borderClass} ${cardBg} ${textPrimary} outline-none focus:ring-2 focus:ring-blue-400`}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="date" value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
                      className={`rounded-lg border px-2 py-1 text-xs ${borderClass} ${cardBg} ${textPrimary}`} />
                    <input type="time" value={draft.start} onChange={(e) => setDraft((d) => ({ ...d, start: e.target.value }))}
                      className={`rounded-lg border px-2 py-1 text-xs ${borderClass} ${cardBg} ${textPrimary}`} />
                    <span className={`text-xs ${textSecondary}`}>到</span>
                    <input type="time" value={draft.end} onChange={(e) => setDraft((d) => ({ ...d, end: e.target.value }))}
                      className={`rounded-lg border px-2 py-1 text-xs ${borderClass} ${cardBg} ${textPrimary}`} />
                    <button type="button" onClick={commitEdit} className="ml-auto flex items-center gap-1 rounded-lg bg-blue-500 px-2 py-1 text-xs text-white"><Check size={12} /> 保存</button>
                    <button type="button" onClick={() => setEditingId(null)} className={`rounded-lg px-2 py-1 text-xs ${hoverBg} ${textSecondary}`}>取消</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 py-2">
                  <button
                    type="button"
                    onClick={() => toggleComplete?.(row.id, (unscheduledTasks || []).some((task) => task.id === row.id) && !(tasks || []).some((task) => task.id === row.id))}
                    data-overview-toggle={row.id}
                    aria-label={row.completed ? '标记为未完成' : '标记为已完成'}
                    className={`h-4 w-4 flex-shrink-0 rounded border ${row.completed ? 'bg-green-500 border-green-500' : darkMode ? 'border-gray-500' : 'border-stone-300'}`}
                  />
                  <button type="button" onClick={() => beginEdit(row)} className="min-w-0 flex-1 text-left">
                    <div className={`truncate text-sm ${row.completed ? 'line-through opacity-60' : ''} ${textPrimary}`}>{row.title}</div>
                    <div className={`text-[11px] ${textSecondary}`}>{row.date || '未安排日期'} · {row.range}</div>
                  </button>
                  <div className="w-24 flex-shrink-0">
                    <div className={`h-1.5 rounded-full ${darkMode ? 'bg-gray-700' : 'bg-stone-200'}`}>
                      <div className="h-1.5 rounded-full bg-amber-400" style={{ width: `${row.percent}%` }} />
                    </div>
                    <div className={`mt-1 text-right text-[10px] ${textSecondary}`}>{row.done}/{row.total} · {row.percent}%</div>
                  </div>
                  <button type="button" onClick={() => removeTask(row.id)} aria-label="删除任务" className={`flex-shrink-0 rounded-lg p-1.5 ${hoverBg} text-stone-400 hover:text-red-500`}>
                    <Trash2 size={14} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
