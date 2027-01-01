import { slotTime } from '../learning/nextStudy.mjs';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlarmClock, Bell, BellRing, Check, CheckCircle2, ChevronDown, Circle, Clock3, History, Settings2 } from 'lucide-react';
import { isTrayMode } from '../utils/trayMode.js';
import { dateToString } from '../utils/taskUtils.js';
import { writeItem } from '../utils/storageWrites.js';
import { readStudyDay } from '../study/timer.js';
import { ALERT_KEY, SEEN_KEY, localDay, safeSettings, studyDay } from './schedule.js';
import { makeDispatcher, recentNotices } from './dispatch.js';
import './studyAlerts.css';

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function feedback(result) {
  if (result?.ok) return result.shown ? '系统已报告显示' : '已提交，显示状态未知';
  if (result?.reason === 'storage') return '本机存储不足，提醒已暂停';
  if (result?.reason === 'throttled') return '操作频繁，请稍后再试';
  return '通知未能发出，请检查系统设置';
}

export function useStudyAlerts({ tasks = [], unscheduledTasks = [], getTasksForDate, isVisibleForUser, onOpen, ready = true } = {}) {
  const [settings, setSettings] = useState(() => safeSettings(read(ALERT_KEY)));
  const [status, setStatus] = useState(null);
  const [background, setBackground] = useState(null);
  const [now, setNow] = useState(() => new Date());
  const [message, setMessage] = useState('');
  const input = useMemo(() => ({ tasks, unscheduledTasks, getTasksForDate, isVisibleForUser }),
    [tasks, unscheduledTasks, getTasksForDate, isVisibleForUser]);
  const current = useRef(null);
  useEffect(() => { current.current = { input, ready, settings, onOpen }; }, [input, ready, settings, onOpen]);

  useEffect(() => {
    if (isTrayMode || !ready || typeof window === 'undefined') return;
    const api = window.studyAlerts;
    let active = true;
    const dispatch = api && makeDispatcher({
      read: () => read(SEEN_KEY),
      write: receipts => writeItem(SEEN_KEY, JSON.stringify(receipts)),
      send: alert => api.send(alert),
    });
    async function check() {
      const instant = new Date();
      const snapshot = current.current;
      if (!active || !snapshot?.ready) return;
      setNow(instant);
      if (!dispatch || !snapshot.settings.enabled) return;
      try {
        const { focusMs, rounds } = readStudyDay(dateToString(instant));
        const results = await dispatch({ ...snapshot.input, settings:snapshot.settings, now:instant, focusMs, rounds });
        if (active && results.length) setMessage(feedback(results.find(r => !r.ok) || results[0]));
      } catch {
        if (active) setMessage('本次提醒未完成，请检查计划');
      }
    }
    function refresh() {
      api?.status?.().then(value => { if (active) setStatus(value); }).catch(() => {});
      window.electronAPI?.getBackgroundSettings?.().then(value => { if (active) setBackground(value); }).catch(() => {});
    }
    const stopOpen = api?.onOpen?.(() => { current.current?.onOpen?.(); refresh(); check(); });
    const stopResume = api?.onResume?.(check);
    refresh();
    const first = setTimeout(check, 1700);
    const timer = setInterval(check, 30000);
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener('focus', check);
      stopOpen?.();
      stopResume?.();
    };
  }, [ready]);

  const update = useCallback((key, value) => {
    const next = safeSettings({ ...settings, [key]:value });
    setSettings(next);
    setMessage(writeItem(ALERT_KEY, JSON.stringify(next)) ? '' : '本次设置未保存');
  }, [settings]);

  async function desktop(key, value) {
    try {
      const applied = await window.electronAPI.setBackgroundSettings({ [key]:value });
      if (!applied) throw new Error();
      setBackground(applied);
      setMessage(applied[key] === value ? '' : '请到系统设置确认');
    } catch { setMessage('系统未应用此设置'); }
  }

  async function test() {
    setMessage('正在测试…');
    try {
      const result = await window.studyAlerts.send({ kind:'test', title:'日历计划', body:'通知测试 · 点击返回复盘' });
      setMessage(feedback(result));
    } catch { setMessage(feedback(null)); }
  }

  return { input, settings, update, now, status, background, desktop, message, test };
}

function Switch({ label, info, value, onChange, disabled }) {
  return <button type="button" className="sa-switch" role="switch" aria-checked={Boolean(value)}
    onClick={() => onChange(!value)} disabled={disabled}>
    <span>{label}{info && <small>{info}</small>}</span><i aria-hidden="true"/>
  </button>;
}

function Settings({ alerts }) {
  const { status, settings, background, update, desktop, message, test } = alerts;
  const setting = (key, label, info) => <Switch key={key} label={label} info={info}
    disabled={key !== 'enabled' && !settings.enabled}
    value={settings[key]} onChange={value => update(key, value)} />;
  return <details className="sa-settings" open>
    <summary>
      <Bell size={17}/><span>提醒设置</span>
      <small>{!settings.enabled ? '已关闭' : status?.supported ? (settings.morning && settings.evening ? '08:00 · 19:00' : settings.morning ? '08:00' : settings.evening ? '19:00' : settings.urgent ? '临期提醒' : '未选择提醒') : '桌面端可用'}</small>
      <ChevronDown size={16}/>
    </summary>
    <div className="sa-controls">
      {status?.supported && <>
        {setting('enabled', '计划通知')}
        {setting('morning', '早间计划', '08:00')}
        {setting('evening', '晚间复盘', '19:00')}
        {setting('urgent', '临期和逾期', '提前 15 分钟 · 全天 22:00')}
        {setting('private', '隐藏任务标题')}
      </>}
      {background?.keepRunningSupported && <Switch label="关闭后留在托盘"
        value={background.keepRunning} onChange={value => desktop('keepRunning', value)} />}
      {background?.supported && <Switch label="开机启动" info={background.openAtLoginNeedsApproval ? '等待系统确认' : null}
        value={background.openAtLogin} onChange={value => desktop('openAtLogin', value)} />}
      {status?.supported && <div className="sa-actions">
        <button type="button" onClick={test}><BellRing size={14}/>测试通知</button>
        {status.settingsAvailable && <button type="button" onClick={() => window.studyAlerts.openSettings()}><Settings2 size={14}/>系统设置</button>}
      </div>}
      <div className="sa-message" role="status">{message || (status?.supported ? '完全退出后暂停提醒' : '请在桌面版检查系统通知')}</div>
    </div>
  </details>;
}

const eventNames = { morning:'早间计划', evening:'晚间复盘', soon:'临近截止', overdue:'逾期提醒' };
const states = { pending:'未确认', shown:'已显示', sent:'已提交', failed:'投递失败' };

function Recent({ now }) {
  const events = recentNotices(read(SEEN_KEY), now.getTime());
  return <div className="sa-list">
    <h4><History size={16}/>近期提醒</h4>
    {events.length ? <ul>{events.map(({ kind, status, at, count }) => {
      const date = new Date(at);
      const stamp = dateToString(date).slice(5) + ' ' + date.toTimeString().slice(0,5);
      return <li key={at+kind+status} className={'sa-row' + (status === 'failed' ? ' sa-late' : '')}>
        <small>{stamp}</small>
        <span>{eventNames[kind]}{count > 1 && ' · ' + count + ' 项'}</span>
        <small>{states[status]}</small>
      </li>;
    })}</ul> : <div className="sa-message">暂无通知记录</div>}
  </div>;
}

function TaskRow({ row, now, onComplete, older = false }) {
  const overdue = row.due <= now.getTime();
  const active = row.editable && onComplete;
  const timing = row.timed ? slotTime(row.task)?.range || new Date(row.due).toTimeString().slice(0,5) : (row.inbox ? '截止' : '全天');
  const label = row.timed ? timing : (older ? '昨天' : timing);
  return <li className={'sa-row' + (overdue ? ' sa-late' : '')}>
    {active ? <button type="button" title="标为完成" aria-label={'完成' + row.title}
      onClick={() => onComplete(row.task)}><Circle size={18}/><CheckCircle2 size={18}/></button> : <Clock3 size={16}/>}
    <span>{row.title}</span><small>{overdue ? label + ' · 逾期' : label}</small>
  </li>;
}

export function StudyAlertsPanel({ alerts, onComplete }) {
  const { input, now } = alerts;
  const { list, pending, done, day } = studyDay({ ...input, now });
  const focus = readStudyDay(day);
  const yesterday = studyDay({ ...input, now:localDay(now,-1) }).pending;
  const missed = yesterday.filter(row => row.due <= now.getTime() && now - row.due <= 86400000);
  const carry = yesterday.filter(row => row.due > now.getTime());
  const dueSoon = studyDay({ ...input, now:localDay(now,1) }).pending
    .filter(row => row.due - now.getTime() <= 15 * 60000);
  const show = [...pending, ...carry, ...dueSoon].sort((a,b) => a.due - b.due);
  return <section className="sa-panel" aria-label="计划提醒">
    <div className="sa-stats">
      <div><small>今日完成</small><strong>{done}<em> / {list.length}</em></strong></div>
      <div><small>专注</small><strong>{Math.floor(focus.focusMs/60000)}<em> 分</em></strong></div>
      <div><small>番茄</small><strong>{focus.rounds}<em> 颗</em></strong></div>
      <div><small>休息</small><strong>{Math.floor(focus.restMs/60000)}<em> 分</em></strong></div>
    </div>
    <Settings alerts={alerts}/>
    <div className="sa-list">
      <h4><AlarmClock size={16}/>未完成<small>{show.length + missed.length} 项</small></h4>
      {show.length + missed.length ? <ul>
        {show.map(row => <TaskRow key={row.day+row.key} row={row} now={now} onComplete={onComplete}/>)}
        {missed.map(row => <TaskRow key={row.day+row.key} row={row} now={now} onComplete={onComplete} older/>)}
      </ul> : <p><Check size={16}/>{done ? '计划全部完成' : '当天没有安排'}</p>}
    </div>
    <Recent now={now}/>
  </section>;
}
