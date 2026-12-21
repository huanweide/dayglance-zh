import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, create } from 'react-test-renderer';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { loaders } from '../../locales.js';
import { DayPlannerContext } from '../../context/DayPlannerContext.jsx';
import { FeaturesContext } from '../../context/FeaturesContext.jsx';
import PlannerCalendar from './PlannerCalendar.jsx';
import TodayPlanPanel from '../TodayPlanPanel.jsx';
import DailyTaskComposer from '../day/DailyTaskComposer.jsx';
import TasksOverviewPanel from './TasksOverviewPanel.jsx';
import { createDailyPlanTask, dailyPriorityMeta, dailyPriorityValue } from '../../utils/dailyTaskPlan.js';

let i18n;
let sequence = 0;
const evt = (overrides = {}) => ({ preventDefault: vi.fn(), stopPropagation: vi.fn(), ...overrides });
const host = (root, key, value) => root.findAll((node) => typeof node.type === 'string'
  && Object.prototype.hasOwnProperty.call(node.props, key)
  && (value === undefined || node.props[key] === value));
const one = (root, key, value) => {
  const found = host(root, key, value);
  if (found.length !== 1) throw new Error('expected one [' + key + '=' + value + '], got ' + found.length);
  return found[0];
};
const textOf = (node) => {
  if (typeof node === 'string') return node;
  return (node.children || []).map(textOf).join(' ');
};
const click = (node) => act(() => { node.props.onClick(evt()); });
const change = (input, value) => act(() => { input.props.onChange({ target: { value } }); });

beforeAll(async () => {
  const bundle = await loaders.en();
  i18n = i18next.createInstance();
  await i18n.init({ lng: 'en', fallbackLng: false, resources: { en: { translation: bundle } }, interpolation: { escapeValue: false } });
});
beforeEach(() => { sequence = 0; });
afterEach(() => { vi.restoreAllMocks(); });

describe('DailyTaskComposer：在日历格内直接录入', () => {
  function mount(props = {}) {
    let renderer;
    act(() => { renderer = create(<DailyTaskComposer dateStr="2026-12-22" variant="cell" {...props} />); });
    return renderer;
  }

  it('名称 + 高/中/低枚举；选高档提交后回调所选日期，清空输入并以状态文字反馈成功', () => {
    const onCreate = vi.fn((input) => ({ ...input, id: 'created-1' }));
    const renderer = mount({ onCreate });
    let root = renderer.root;
    expect(one(root, 'data-daily-task-submit').props.disabled).toBe(true);
    expect(host(root, 'data-priority-option').map((n) => n.props['data-priority-option'])).toEqual(['high', 'medium', 'low']);
    expect(one(root, 'data-priority-option', 'medium').props['aria-pressed']).toBe(true);
    click(one(root, 'data-priority-option', 'high'));
    expect(one(root, 'data-priority-option', 'high').props['aria-pressed']).toBe(true);
    expect(one(root, 'data-priority-option', 'medium').props['aria-pressed']).toBe(false);
    change(one(root, 'data-daily-task-title'), '  交实验报告  ');
    root = renderer.root;
    expect(one(root, 'data-daily-task-submit').props.disabled).toBe(false);
    const submit = evt();
    act(() => { one(root, 'data-daily-task-composer', 'cell').props.onSubmit(submit); });
    root = renderer.root;
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith({ title: '交实验报告', date: '2026-12-22', priority: 3 });
    expect(submit.preventDefault).toHaveBeenCalled();
    expect(submit.stopPropagation).toHaveBeenCalled();
    expect(one(root, 'data-daily-task-title').props.value).toBe('');
    const feedback = one(root, 'data-daily-task-feedback', 'created');
    expect(feedback.props.role).toBe('status');
    expect(textOf(feedback)).toContain('已创建 · 高');
    expect(host(root, 'role', 'dialog')).toHaveLength(0);
  });

  it('创建失败显示错误且保留已输入名称，不伪装成功', () => {
    const onCreate = vi.fn(() => null);
    const renderer = mount({ onCreate });
    change(one(renderer.root, 'data-daily-task-title'), '交实验报告');
    act(() => { one(renderer.root, 'data-daily-task-composer', 'cell').props.onSubmit(evt()); });
    expect(one(renderer.root, 'data-daily-task-feedback', 'error').props.role).toBe('alert');
    expect(textOf(one(renderer.root, 'data-daily-task-feedback', 'error'))).toContain('没有创建成功');
    expect(one(renderer.root, 'data-daily-task-title').props.value).toBe('交实验报告');
    expect(host(renderer.root, 'data-daily-task-feedback', 'created')).toHaveLength(0);
  });

  it('格内点击冒泡被拦截；Escape 只取消当前格输入，不冒泡到选日/快捷键', () => {
    const onCancel = vi.fn();
    const renderer = mount({ onCancel, onCreate: vi.fn() });
    const form = one(renderer.root, 'data-daily-task-composer', 'cell');
    const clickEvent = evt();
    act(() => { form.props.onClick(clickEvent); });
    expect(clickEvent.stopPropagation).toHaveBeenCalled();
    const keyEvent = evt({ key: 'Escape' });
    act(() => { form.props.onKeyDown(keyEvent); });
    expect(keyEvent.stopPropagation).toHaveBeenCalled();
    expect(keyEvent.preventDefault).toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('创建回调抛异常时也显示错误并保留输入，不会把异常留成白屏或伪装成功', () => {
    const onCreate = vi.fn(() => { throw new Error('storage unavailable'); });
    const renderer = mount({ onCreate });
    change(one(renderer.root, 'data-daily-task-title'), '交实验报告');
    act(() => { one(renderer.root, 'data-daily-task-composer', 'cell').props.onSubmit(evt()); });
    expect(textOf(one(renderer.root, 'data-daily-task-feedback', 'error'))).toContain('没有创建成功');
    expect(one(renderer.root, 'data-daily-task-title').props.value).toBe('交实验报告');
    expect(host(renderer.root, 'data-daily-task-feedback', 'created')).toHaveLength(0);
  });

  it('Today 使用的 panel 变体显示完整优先级名称，默认中档', () => {
    const onCreate = vi.fn((input) => ({ ...input, id: 'p1' }));
    let renderer;
    act(() => { renderer = create(<DailyTaskComposer dateStr="2026-12-21" variant="panel" onCreate={onCreate} />); });
    expect(one(renderer.root, 'data-priority-option', 'medium').props['aria-pressed']).toBe(true);
    change(one(renderer.root, 'data-daily-task-title'), '背单词');
    act(() => { one(renderer.root, 'data-daily-task-composer', 'panel').props.onSubmit(evt()); });
    expect(onCreate).toHaveBeenCalledWith({ title: '背单词', date: '2026-12-21', priority: 2 });
    expect(textOf(one(renderer.root, 'data-daily-task-feedback', 'created'))).toContain('已创建 · 中优先级');
  });
});

const legacy = { id: 'legacy-timed', title: '旧定时任务', date: '2026-12-22', startTime: '09:00', duration: 30, isAllDay: false, priority: 3, completed: false };
const baseTask = (id, title, date, priority, completed, createdAt) => ({ id, title, date, priority, completed, createdAt, isAllDay: true, startTime: null, duration: 0, color: dailyPriorityMeta(priority).taskColor });
const initialTasks = [
  baseTask('high-done', '交实验报告', '2026-12-22', 3, true, '2026-12-20T10:00:00.000Z'),
  baseTask('high', '复习线性代数', '2026-12-22', 3, false, '2026-12-20T10:00:01.000Z'),
  baseTask('medium', '跑三公里', '2026-12-22', 2, false, '2026-12-20T10:00:02.000Z'),
  baseTask('low', '取快递', '2026-12-22', 1, false, '2026-12-20T10:00:03.000Z'),
  baseTask('tomorrow', '预习概率论', '2026-12-23', 3, false, '2026-12-20T10:00:04.000Z'),
];

// 月历与 Today 共用同一份 state 和同一组动作：这里模拟 App 中二者的真实关系。
function Unified({ todayStr = '2026-12-22', selectedStr = '2026-12-22', goToDate, openTask, compact = false }) {
  const [tasks, setTasks] = React.useState(initialTasks);
  const addDailyTask = ({ title, date, priority }) => {
    const task = createDailyPlanTask({ title, date, priority, id: 'new-' + (++sequence) });
    if (!task) return null;
    setTasks((prev) => [...prev, task]);
    return task;
  };
  const updateDailyTaskPriority = (id, priority) => {
    const next = dailyPriorityValue(priority);
    if (next === null) return false;
    const meta = dailyPriorityMeta(next);
    setTasks((prev) => prev.map((task) => task.id === id ? { ...task, priority: next, color: meta.taskColor } : task));
    return true;
  };
  const toggleComplete = (id) => {
    setTasks((prev) => prev.map((task) => task.id === id ? { ...task, completed: !task.completed } : task));
  };
  const planner = {
    tasks, unscheduledTasks: [], selectedDate: new Date(selectedStr + 'T12:00:00'), getTodayStr: () => todayStr,
    goToDate, openMobileEditTask: openTask, toggleComplete, addDailyTask, updateDailyTaskPriority, weekStartDay: 1,
  };
  const features = { projects: [], goals: [], goalsProjectsEnabled: true, isVisibleForUser: () => true };
  return (
    <I18nextProvider i18n={i18n}>
      <DayPlannerContext.Provider value={planner}>
        <FeaturesContext.Provider value={features}>
          <div>
            <PlannerCalendar year={2026} month={12} compact={compact} itemsForDate={(dateStr) => dateStr === '2026-12-22' ? [legacy] : []} />
            <TodayPlanPanel dateStr={todayStr} />
          </div>
        </FeaturesContext.Provider>
      </DayPlannerContext.Provider>
    </I18nextProvider>
  );
}

function mountUnified(spies = {}) {
  const props = { goToDate: vi.fn(), openTask: vi.fn(), ...spies };
  let renderer;
  act(() => { renderer = create(<Unified {...props} />); });
  return { renderer, props };
}
const panelGroups = (root) => one(root, 'data-today-plan-panel').findAll((n) => n.type === 'div' && n.props['data-today-priority-group'] !== undefined);
const dayGroups = (root, dateStr) => one(root, 'data-planner-day', dateStr).findAll((n) => n.type === 'div' && n.props['data-priority-group'] !== undefined);
const panelIds = (root) => one(root, 'data-today-plan-panel').findAll((n) => n.type === 'div' && n.props['data-today-plan-task'] !== undefined).map((n) => n.props['data-today-plan-task']);
const groupIds = (groups, key) => groups.find((g) => g.props['data-priority-group'] === key || g.props['data-today-priority-group'] === key).findAll((n) => n.type === 'div' && (n.props['data-planner-task'] !== undefined || n.props['data-today-plan-task'] !== undefined)).map((n) => n.props['data-planner-task'] || n.props['data-today-plan-task']);

describe('月历格 × Today：同一份任务、按日归属、分类与勾选实时同步', () => {
  it('今天只显示归属今天的任务，按高→中→低分组，已完成仍保留在 Today 并计入进度', () => {
    const { renderer } = mountUnified();
    const root = renderer.root;
    const panel = one(root, 'data-today-plan-panel');
    expect(panel.props['data-plan-date']).toBe('2026-12-22');
    expect(panelGroups(root).map((g) => g.props['data-today-priority-group'])).toEqual(['high', 'medium', 'low']);
    expect(panelIds(root)).toEqual(['high-done', 'high', 'medium', 'low']);
    expect(textOf(panel)).not.toContain('旧定时任务');
    expect(textOf(panel)).not.toContain('预习概率论');
    expect(one(root, 'data-today-plan-progress').children.join('')).toContain('完成 1/4');
    expect(panel.findAll((n) => n.type === 'button' && n.props.role === 'checkbox').map((n) => [n.props['aria-checked'], n.props['data-daily-task-toggle']])).toEqual([[true, 'high-done'], [false, 'high'], [false, 'medium'], [false, 'low']]);
    const calendarGroups = dayGroups(root, '2026-12-22');
    expect(calendarGroups.map((g) => g.props['data-priority-group'])).toEqual(['high', 'medium', 'low']);
    expect(groupIds(calendarGroups, 'high')).toEqual(['high-done', 'high']);
    expect(groupIds(dayGroups(root, '2026-12-23'), 'high')).toEqual(['tomorrow']);
    expect(host(root, 'data-planner-toggle').map((n) => n.props['data-planner-toggle']).sort()).toEqual(['high', 'high-done', 'low', 'medium', 'tomorrow']);
    expect(host(root, 'data-planner-task', 'legacy-timed')).toHaveLength(1);
  });

  it('日历格点对勾只切换状态，不打开编辑弹窗；Today 保留任务并同步对勾与完成数，再点可恢复未完成', () => {
    const { renderer, props } = mountUnified();
    click(one(renderer.root, 'data-planner-toggle', 'high'));
    expect(props.openTask).not.toHaveBeenCalled();
    expect(props.goToDate).not.toHaveBeenCalled();
    expect(one(renderer.root, 'data-planner-toggle', 'high').props['aria-checked']).toBe(true);
    expect(one(renderer.root, 'data-daily-task-toggle', 'high').props['aria-checked']).toBe(true);
    expect(one(renderer.root, 'data-today-plan-progress').children.join('')).toContain('完成 2/4');
    expect(groupIds(dayGroups(renderer.root, '2026-12-22'), 'high')).toEqual(['high-done', 'high']);
    expect(textOf(one(renderer.root, 'data-planner-task-title', 'high'))).toContain('复习线性代数');
    // 从 Today 反向取消勾选，日历格同步恢复为未完成，任务没有消失也没有换组。
    click(one(renderer.root, 'data-daily-task-toggle', 'high'));
    expect(one(renderer.root, 'data-planner-toggle', 'high').props['aria-checked']).toBe(false);
    expect(one(renderer.root, 'data-daily-task-toggle', 'high').props['aria-checked']).toBe(false);
    expect(one(renderer.root, 'data-today-plan-progress').children.join('')).toContain('完成 1/4');
    expect(groupIds(dayGroups(renderer.root, '2026-12-22'), 'high')).toEqual(['high-done', 'high']);
  });

  it('点优先级标签在月历与 Today 同时换组换色：高→中→低，名称与完成态不变', () => {
    const { renderer } = mountUnified();
    click(one(renderer.root, 'data-planner-priority', 'high'));
    let calendarGroups = dayGroups(renderer.root, '2026-12-22');
    expect(calendarGroups.map((g) => g.props['data-priority-group'])).toEqual(['high', 'medium', 'low']);
    expect(groupIds(calendarGroups, 'high')).toEqual(['high-done']);
    expect(groupIds(calendarGroups, 'medium')).toEqual(['high', 'medium']);
    expect(one(renderer.root, 'data-planner-task', 'high').props['data-task-priority']).toBe('medium');
    expect(one(renderer.root, 'data-today-plan-task', 'high').props['data-task-priority']).toBe('medium');
    const movedBadge = one(renderer.root, 'data-planner-task', 'high').find((n) => n.type === 'button' && n.props['data-priority-badge'] !== undefined);
    expect(movedBadge.props['data-priority-badge']).toBe('medium');
    expect(textOf(movedBadge).trim()).toBe('中');
    expect(groupIds(panelGroups(renderer.root), 'medium')).toEqual(['high', 'medium']);
    expect(one(renderer.root, 'data-daily-task-toggle', 'high').props['aria-checked']).toBe(false);
    // 从 Today 继续切到低档，同样回到日历格。
    click(one(renderer.root, 'data-daily-task-priority', 'high'));
    expect(one(renderer.root, 'data-planner-task', 'high').props['data-task-priority']).toBe('low');
    expect(one(renderer.root, 'data-today-plan-task', 'high').props['data-task-priority']).toBe('low');
    // 换组不重置创建时间：最早创建的 high 仍排在 low 前面，勾选/换组均不跳位。
    expect(groupIds(dayGroups(renderer.root, '2026-12-22'), 'low')).toEqual(['high', 'low']);
    expect(groupIds(panelGroups(renderer.root), 'low')).toEqual(['high', 'low']);
    expect(textOf(one(renderer.root, 'data-planner-task-title', 'high'))).toContain('复习线性代数');
    const lowBadge = one(renderer.root, 'data-planner-task', 'high').find((n) => n.type === 'button' && n.props['data-priority-badge'] !== undefined);
    expect(lowBadge.props['data-priority-badge']).toBe('low');
    expect(textOf(lowBadge).trim()).toBe('低');
  });

  it('日历格直接录入：展开输入不选日/不弹窗，创建成功后只出现在所选日期与相同优先级组；反馈后仍可继续输入', () => {
    const { renderer, props } = mountUnified();
    click(one(renderer.root, 'data-planner-add-task', '2026-12-23'));
    expect(props.goToDate).not.toHaveBeenCalled();
    expect(props.openTask).not.toHaveBeenCalled();
    expect(host(renderer.root, 'role', 'dialog')).toHaveLength(0);
    expect(one(renderer.root, 'data-daily-task-composer', 'cell').props['data-task-date']).toBe('2026-12-23');
    expect(dayGroups(renderer.root, '2026-12-21')).toHaveLength(0);
    click(one(renderer.root, 'data-daily-task-composer', 'cell').find((n) => n.type === 'button' && n.props['data-priority-option'] === 'high'));
    change(one(renderer.root, 'data-daily-task-composer', 'cell').find((n) => n.type === 'input'), '给导师发邮件');
    act(() => { one(renderer.root, 'data-daily-task-composer', 'cell').props.onSubmit(evt()); });
    const cell23 = one(renderer.root, 'data-planner-day', '2026-12-23');
    expect(textOf(cell23)).toContain('给导师发邮件');
    expect(textOf(cell23)).toContain('预习概率论');
    expect(groupIds(dayGroups(renderer.root, '2026-12-23'), 'high')).toEqual(['tomorrow', 'new-1']);
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-22'))).not.toContain('给导师发邮件');
    expect(panelIds(renderer.root)).not.toContain('new-1');
    expect(one(renderer.root, 'data-today-plan-progress').children.join('')).toContain('完成 1/4');
    expect(one(renderer.root, 'data-daily-task-feedback', 'created').props['data-created-task-id']).toBe('new-1');
    expect(textOf(one(renderer.root, 'data-daily-task-feedback', 'created'))).toContain('已创建 · 高');
    expect(one(renderer.root, 'data-daily-task-composer', 'cell').find((n) => n.type === 'input').props.value).toBe('');
    // 表单仍停留当前格，可连续添加；取消按钮才收起。
    expect(one(renderer.root, 'data-daily-task-composer', 'cell')).toBeTruthy();
    click(one(renderer.root, 'data-daily-task-cancel'));
    expect(host(renderer.root, 'data-daily-task-composer', 'cell')).toHaveLength(0);
    expect(host(renderer.root, 'data-planner-add-task', '2026-12-23')).toHaveLength(1);
  });

  it('Today 内联录入当天任务：所选低优先级进入 Today 与月历同一格，不串到明天；切换日期后 Today 显示对应日期的任务', () => {
    const { renderer } = mountUnified();
    const panelComposer = () => one(renderer.root, 'data-daily-task-composer', 'panel');
    expect(panelComposer().props['data-task-date']).toBe('2026-12-22');
    click(panelComposer().find((n) => n.type === 'button' && n.props['data-priority-option'] === 'low'));
    change(panelComposer().find((n) => n.type === 'input'), '买牛奶');
    act(() => { panelComposer().props.onSubmit(evt()); });
    expect(panelIds(renderer.root)).toEqual(['high-done', 'high', 'medium', 'low', 'new-1']);
    expect(groupIds(panelGroups(renderer.root), 'low')).toEqual(['low', 'new-1']);
    expect(groupIds(dayGroups(renderer.root, '2026-12-22'), 'low')).toEqual(['low', 'new-1']);
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-23'))).not.toContain('买牛奶');
    expect(one(renderer.root, 'data-daily-task-feedback', 'created').props['data-created-task-id']).toBe('new-1');
    expect(textOf(one(renderer.root, 'data-daily-task-feedback', 'created'))).toContain('已创建 · 低优先级');
    expect(one(renderer.root, 'data-today-plan-progress').children.join('')).toContain('完成 1/5');

    // 切到所属另一天：Today 的日期、任务与进度一起切换；月历仍按日期各归各格。
    act(() => { renderer.update(<Unified todayStr="2026-12-23" selectedStr="2026-12-23" />); });
    expect(one(renderer.root, 'data-today-plan-panel').props['data-plan-date']).toBe('2026-12-23');
    expect(panelIds(renderer.root)).toEqual(['tomorrow']);
    const panelText = textOf(one(renderer.root, 'data-today-plan-panel'));
    expect(panelText).toContain('预习概率论');
    expect(panelText).not.toContain('买牛奶');
    expect(panelText).not.toContain('复习线性代数');
    expect(one(renderer.root, 'data-today-plan-progress').children.join('')).toContain('完成 0/1');
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-22'))).toContain('买牛奶');
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-22'))).not.toContain('预习概率论');
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-23'))).toContain('预习概率论');
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-23'))).not.toContain('买牛奶');

    // 回到今天，已完成状态与先前录入的任务仍在。
    act(() => { renderer.update(<Unified todayStr="2026-12-22" selectedStr="2026-12-22" />); });
    expect(panelIds(renderer.root)).toEqual(['high-done', 'high', 'medium', 'low', 'new-1']);
    expect(one(renderer.root, 'data-today-plan-progress').children.join('')).toContain('完成 1/5');
  });
});

const classTokens = (node) => String(node.props.className || '').split(/\s+/);
const hasAllClasses = (node, wanted) => wanted.every((token) => classTokens(node).includes(token));
const visualOf = (button) => button.findAll((n) => typeof n.type === 'string' && n.props['aria-hidden'] === 'true');

describe('重设计回归：红黄绿小圆点、中性完成控件、可随任务增高的月历周行', () => {
  it('三档等级在 Today 和月历任务行里都只用 6px 的纯色圆点作等级标识', () => {
    const { renderer } = mountUnified();
    const expected = { high: 'bg-red-500', medium: 'bg-yellow-400', low: 'bg-emerald-500' };
    for (const [key, color] of Object.entries(expected)) {
      for (const scope of ['calendar', 'today']) {
        const rows = scope === 'calendar' ? host(renderer.root, 'data-planner-task') : host(renderer.root, 'data-today-plan-task');
        const row = rows.find((node) => node.props['data-task-priority'] === key);
        expect(row, `${scope} ${key} row`).toBeTruthy();
        const badge = row.find((node) => node.type === 'button' && node.props['data-priority-badge'] !== undefined);
        expect(badge.props['data-priority-badge']).toBe(key);
        const dots = visualOf(badge);
        expect(dots, `${scope} ${key} one priority dot`).toHaveLength(1);
        expect(hasAllClasses(dots[0], ['h-1.5', 'w-1.5', 'rounded-full', color])).toBe(true);
        expect(classTokens(dots[0]).some((token) => /^h-(?:2|3|4|5|6|8)$/.test(token))).toBe(false);
      }
    }
  });

  it('勾选控件保持中性：Today 18px、月历 14px 的细边小圆，完成才变蓝，不再使用彩色大圈或彩色徽章底', () => {
    const { renderer } = mountUnified();
    for (const variant of ['calendar', 'today']) {
      const toggleKey = variant === 'calendar' ? 'data-planner-toggle' : 'data-daily-task-toggle';
      const pendingOuter = one(renderer.root, toggleKey, 'high');
      const pendingVisual = visualOf(pendingOuter);
      expect(pendingVisual).toHaveLength(1);
      expect(hasAllClasses(pendingVisual[0], variant === 'calendar' ? ['h-3.5', 'w-3.5'] : ['h-[18px]', 'w-[18px]'])).toBe(true);
      expect(hasAllClasses(pendingVisual[0], ['rounded-full', 'border-[1.5px]', 'text-transparent'])).toBe(true);
      expect(classTokens(pendingVisual[0]).some((token) => /^(?:border|bg|ring|text)-(?:rose|amber|red|yellow|emerald)-/.test(token))).toBe(false);
      const doneVisual = visualOf(one(renderer.root, toggleKey, 'high-done'))[0];
      expect(classTokens(doneVisual)).toContain('bg-blue-600');
      expect(classTokens(doneVisual)).toContain('border-blue-600');
      expect(variant === 'today' ? pendingOuter.props.className.includes('h-8 w-8') : pendingOuter.props.className.includes('h-6 w-6')).toBe(true);
    }
  });

  it('周行允许随内容增高而不是被均分高度压扁；多档任务全部渲染，不静默截断', () => {
    const { renderer } = mountUnified();
    const weeks = host(renderer.root, 'data-planner-week');
    expect(weeks.length).toBeGreaterThanOrEqual(4);
    for (const week of weeks) {
      expect(week.props.style.flexShrink).toBe(0);
      expect(week.props.style.flexBasis).toBe('auto');
      expect(week.props.style.flexGrow).toBeGreaterThan(0);
      expect(parseFloat(week.props.style.minHeight)).toBe(70);
    }
    const day22 = one(renderer.root, 'data-planner-day', '2026-12-22');
    expect(host(day22, 'data-planner-task').map((node) => node.props['data-planner-task'])).toEqual(['high-done', 'high', 'medium', 'low', 'legacy-timed']);
    expect(host(day22, 'data-priority-group').map((node) => node.props['data-priority-group'])).toEqual(['high', 'medium', 'low']);
  });
});

describe('稳健性：手机全宽内联编辑、真实滚动区域与所有任务完成来源', () => {
  it('桌面仍原地编辑；手机点添加后把完整表单移到所在周下方，交互仍只归属该日期且不弹窗', () => {
    expect(host(mountUnified().renderer.root, 'data-daily-task-composer', 'inline')).toHaveLength(0);
    const { renderer, props } = mountUnified({ compact: true });
    const root = renderer.root;
    const scroll = one(root, 'data-planner-scroll');
    expect(scroll.props.role).toBe('region');
    expect(scroll.props.tabIndex).toBe(0);
    expect(scroll.props.onScroll).toBeTypeOf('function');
    expect(hasAllClasses(scroll, ['min-h-0', 'flex-1', 'overflow-y-auto', 'overscroll-contain'])).toBe(true);
    // 空列表不伪造溢出状态，不显示假的滚动提示。
    expect(host(root, 'data-planner-scroll-down')).toHaveLength(0);
    expect(host(root, 'data-planner-scroll-up')).toHaveLength(0);

    click(one(root, 'data-planner-add-task', '2026-12-23'));
    expect(props.goToDate).not.toHaveBeenCalled();
    expect(props.openTask).not.toHaveBeenCalled();
    expect(host(root, 'role', 'dialog')).toHaveLength(0);
    expect(host(root, 'data-daily-task-composer', 'cell')).toHaveLength(0);
    expect(host(root, 'data-mobile-composer-anchor', '2026-12-23')).toHaveLength(1);
    const hostSection = one(root, 'data-planner-mobile-composer', '2026-12-23');
    expect(hostSection.props['data-task-date']).toBe('2026-12-23');
    expect(textOf(hostSection)).toContain('仅归属所选日期');
    const inline = one(root, 'data-daily-task-composer', 'inline');
    expect(inline.props['data-task-date']).toBe('2026-12-23');
    expect(inline.find((n) => n.type === 'input').props.placeholder).toContain('这一天');
    expect(inline.findAll((n) => n.type === 'button').some((n) => n.props['data-daily-task-cancel'] !== undefined)).toBe(true);
    click(inline.find((n) => n.type === 'button' && n.props['data-priority-option'] === 'high'));
    change(one(root, 'data-daily-task-composer', 'inline').find((n) => n.type === 'input'), '手机全宽录入');
    act(() => { one(root, 'data-daily-task-composer', 'inline').props.onSubmit(evt()); });
    expect(groupIds(dayGroups(renderer.root, '2026-12-23'), 'high')).toEqual(['tomorrow', 'new-1']);
    expect(textOf(one(renderer.root, 'data-planner-day', '2026-12-22'))).not.toContain('手机全宽录入');
    expect(panelIds(renderer.root)).not.toContain('new-1');
    expect(one(renderer.root, 'data-daily-task-feedback', 'created').props['data-created-task-id']).toBe('new-1');
    expect(textOf(one(renderer.root, 'data-daily-task-feedback', 'created'))).toContain('已创建 · 高');
    expect(one(renderer.root, 'data-daily-task-composer', 'inline').find((n) => n.type === 'input').props.value).toBe('');
    expect(host(renderer.root, 'role', 'dialog')).toHaveLength(0);
    // 取消只收起所选格的编辑带，恢复添加入口；任务已保存不随之撤销。
    click(one(renderer.root, 'data-daily-task-cancel'));
    expect(host(renderer.root, 'data-daily-task-composer', 'inline')).toHaveLength(0);
    expect(host(renderer.root, 'data-planner-mobile-composer', '2026-12-23')).toHaveLength(0);
    expect(host(renderer.root, 'data-mobile-composer-anchor', '2026-12-23')).toHaveLength(0);
    expect(host(renderer.root, 'data-planner-add-task', '2026-12-23')).toHaveLength(1);
    expect(groupIds(dayGroups(renderer.root, '2026-12-23'), 'high')).toEqual(['tomorrow', 'new-1']);
  });
});

function mountOverview(initialTasks, initialUnscheduled = []) {
  const calls = [];
  function Harness() {
    const [tasks, setTasks] = React.useState(initialTasks);
    const [unscheduled, setUnscheduled] = React.useState(initialUnscheduled);
    const toggleComplete = (id, fromInbox) => {
      calls.push([id, fromInbox]);
      const flip = (list) => list.map((task) => task.id === id ? { ...task, completed: !task.completed } : task);
      if (fromInbox) setUnscheduled(flip); else setTasks(flip);
    };
    const planner = { tasks, unscheduledTasks: unscheduled, setTasks, setUnscheduledTasks: setUnscheduled, toggleComplete };
    return (
      <I18nextProvider i18n={i18n}>
        <DayPlannerContext.Provider value={planner}>
          <TasksOverviewPanel onClose={() => {}} />
        </DayPlannerContext.Provider>
      </I18nextProvider>
    );
  }
  let renderer;
  act(() => { renderer = create(<Harness />); });
  return { renderer, calls };
}

describe('所有任务：勾选写入正确的来源列表，不再只对收件箱生效', () => {
  it('已排每日任务按 tasks 切换并保留优先级；收件箱仍按 unscheduledTasks 切换，回来可见', () => {
    const daily = baseTask('daily-review', '每日复盘任务', '2026-12-22', 3, false, '2026-12-20T10:00:00.000Z');
    const inbox = { id: 'inbox-note', title: '收件箱小事', priority: 3, completed: false };
    const { renderer, calls } = mountOverview([daily], [inbox]);
    click(one(renderer.root, 'data-overview-toggle', 'daily-review'));
    expect(calls).toEqual([['daily-review', false]]);
    expect(host(renderer.root, 'data-overview-toggle', 'daily-review')).toHaveLength(0);
    click(one(renderer.root, 'data-overview-toggle', 'inbox-note'));
    expect(calls).toEqual([['daily-review', false], ['inbox-note', true]]);
    expect(host(renderer.root, 'data-overview-toggle', 'inbox-note')).toHaveLength(0);
    // 打开“全部”：已完成的行仍在，可再次点对勾恢复未完成（每日任务继续传 false）。
    const allButton = renderer.root.findAll((n) => n.type === 'button' && textOf(n).trim() === '全部')[0];
    click(allButton);
    expect(one(renderer.root, 'data-overview-toggle', 'daily-review').props['aria-label']).toBe('标记为未完成');
    expect(one(renderer.root, 'data-overview-toggle', 'inbox-note').props['aria-label']).toBe('标记为未完成');
    click(one(renderer.root, 'data-overview-toggle', 'daily-review'));
    expect(calls[calls.length - 1]).toEqual(['daily-review', false]);
    expect(one(renderer.root, 'data-overview-toggle', 'daily-review').props['aria-label']).toBe('标记为已完成');
  });
});