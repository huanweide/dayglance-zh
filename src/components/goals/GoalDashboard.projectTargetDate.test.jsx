import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, create } from 'react-test-renderer';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { loaders } from '../../locales.js';
import { DayPlannerContext } from '../../context/DayPlannerContext.jsx';
import { FeaturesContext } from '../../context/FeaturesContext.jsx';
import { SyncContext } from '../../context/SyncContext.jsx';
import { ProjectForm } from './GoalDashboard.jsx';

// The project form's start/target-date fields: a project carries its own date
// range, independent of its tasks' deadlines, under the same names and labels
// goals use. The form must show them, save them, clear them, and reject an
// inverted range. The save rides the existing addProject/updateProject spread,
// so this pins the fields handed over rather than the merge itself.

const planner = {
  tasks: [], unscheduledTasks: [], isMobile: false, isTablet: false, darkMode: false, use24HourClock: false,
  cardBg: 'bg-white', borderClass: 'border-stone-200', textPrimary: 'text-stone-900', textSecondary: 'text-stone-500', hoverBg: 'hover:bg-stone-100',
};

async function enI18n() {
  const bundle = await loaders.en();
  const inst = i18next.createInstance();
  await inst.init({ lng: 'en', fallbackLng: false, resources: { en: { translation: bundle } }, interpolation: { escapeValue: false } });
  return inst;
}

const wrap = (i18n, children, { projects = [], goals = [] } = {}) => (
  <I18nextProvider i18n={i18n}>
    <DayPlannerContext.Provider value={planner}>
      <FeaturesContext.Provider value={{ multiUserEnabled: false, users: [], goals, projects }}>
        <SyncContext.Provider value={{ obsidianConfig: { enabled: false } }}>
          {children}
        </SyncContext.Provider>
      </FeaturesContext.Provider>
    </DayPlannerContext.Provider>
  </I18nextProvider>
);

const project = { id: 'p1', title: 'Roof', status: 'active', startDate: '2026-10-01', targetDate: '2026-11-01' };

async function renderForm(props, ctx) {
  const root = { current: null };
  await act(async () => {
    root.current = create(wrap(await enI18n(), <ProjectForm {...props} />, ctx));
  });
  return root.current.root;
}

const startInput = (root) => root.findByProps({ id: 'project-start-date' });
const targetInput = (root) => root.findByProps({ id: 'project-target-date' });
const titleInput = (root) => root.findAll((node) => node.type === 'input' && node.props.type !== 'date')[0];
const buttonText = (node) => (node.children || []).filter((child) => typeof child === 'string').join('');
const clearButtons = (root) => root.findAll((node) => node.type === 'button' && buttonText(node) === 'Clear');
const submit = async (root) => {
  await act(async () => { root.findByType('form').props.onSubmit({ preventDefault() {} }); });
};
const change = async (node, value) => {
  await act(async () => { node.props.onChange({ target: { value } }); });
};

const clearButtonFor = (input) => input.parent.findByType('button');
const dateErrors = (root) => root.findAllByProps({ 'data-project-date-error': true });

describe('ProjectForm dates', () => {
  it('labels start and target dates with the goal/common wording, not as task deadlines', async () => {
    const root = await renderForm({ initial: project, goals: [], onSave: vi.fn(), onCancel: vi.fn() }, { projects: [project] });
    expect(startInput(root).props['data-project-start-date']).toBe(true);
    expect(targetInput(root).props['data-project-target-date']).toBe(true);
    const labels = root.findAll((node) => node.type === 'label').map((node) => node.children.join(''));
    expect(labels).toContain('Start date');
    expect(labels).toContain('Target date');
    expect(labels).not.toContain('Deadline');
  });

  it('prefills an existing project\'s start and target dates and clears them independently', async () => {
    const root = await renderForm({ initial: project, goals: [], onSave: vi.fn(), onCancel: vi.fn() }, { projects: [project] });
    expect(startInput(root).props.value).toBe('2026-10-01');
    expect(targetInput(root).props.value).toBe('2026-11-01');
    expect(clearButtons(root)).toHaveLength(2);

    await act(async () => { clearButtonFor(startInput(root)).props.onClick(); });
    expect(startInput(root).props.value).toBe('');
    expect(targetInput(root).props.value).toBe('2026-11-01');

    await act(async () => { clearButtonFor(targetInput(root)).props.onClick(); });
    expect(targetInput(root).props.value).toBe('');
    expect(clearButtons(root)).toHaveLength(0);
  });

  it('renders both dates empty with no Clear for a new project', async () => {
    const root = await renderForm({ initial: null, goals: [], onSave: vi.fn(), onCancel: vi.fn() });
    expect(startInput(root).props.value).toBe('');
    expect(targetInput(root).props.value).toBe('');
    expect(clearButtons(root)).toHaveLength(0);
  });

  it('hands chosen start and target dates to onSave with the rest of the project fields', async () => {
    const onSave = vi.fn();
    const root = await renderForm({ initial: null, goals: [], onSave, onCancel: vi.fn() });
    await change(titleInput(root), 'Roof');
    await change(startInput(root), '2026-11-01');
    await change(targetInput(root), '2026-12-01');
    await submit(root);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({
      title: 'Roof', startDate: '2026-11-01', targetDate: '2026-12-01',
    });
  });

  it('saves an emptied start date as undefined, which updateProject merges away', async () => {
    const onSave = vi.fn();
    const root = await renderForm({ initial: project, goals: [], onSave, onCancel: vi.fn() }, { projects: [project] });
    await change(startInput(root), '');
    await submit(root);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect('startDate' in onSave.mock.calls[0][0]).toBe(true);
    expect(onSave.mock.calls[0][0].startDate).toBeUndefined();
    expect(onSave.mock.calls[0][0].targetDate).toBe('2026-11-01');
  });

  it('saves an emptied target date as undefined', async () => {
    const onSave = vi.fn();
    const root = await renderForm({ initial: project, goals: [], onSave, onCancel: vi.fn() }, { projects: [project] });
    await change(targetInput(root), '');
    await submit(root);
    expect(onSave.mock.calls[0][0].targetDate).toBeUndefined();
  });

  it('shows a date-order error and blocks an inverted range until it is corrected', async () => {
    const onSave = vi.fn();
    const root = await renderForm({ initial: null, goals: [], onSave, onCancel: vi.fn() });
    await change(titleInput(root), 'Roof');
    await change(startInput(root), '2026-12-02');
    await change(targetInput(root), '2026-12-01');

    expect(dateErrors(root)).toHaveLength(1);
    expect(dateErrors(root)[0].children.join('')).toBe('Start date is after the target date.');
    await submit(root);
    expect(onSave).not.toHaveBeenCalled();

    await change(startInput(root), '2026-12-01');
    expect(dateErrors(root)).toHaveLength(0);
    await submit(root);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave.mock.calls[0][0]).toMatchObject({ startDate: '2026-12-01', targetDate: '2026-12-01' });
  });
});
