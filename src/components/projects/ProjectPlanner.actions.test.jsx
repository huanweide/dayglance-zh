import React from 'react';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import i18next from 'i18next';
import { I18nextProvider } from 'react-i18next';
import { loaders } from '../../locales.js';
import { DayPlannerContext } from '../../context/DayPlannerContext.jsx';
import { FeaturesContext } from '../../context/FeaturesContext.jsx';
import { SyncContext } from '../../context/SyncContext.jsx';
import ProjectPlanner from './ProjectPlanner.jsx';

// 长期计划面板必须能就地改名/删除，而不是只能看。
// 这两个接缝（按钮）是用户点得到的入口；点击行为在浏览器里验证。

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const noop = () => {};

const project = {
  id: 'p1', title: '单片机冲刺', color: 'bg-orange-500', goalId: null, description: '',
  targetDate: '2026-12-20',
};

async function render() {
  const bundle = await loaders.en();
  const inst = i18next.createInstance();
  await inst.init({ lng: 'en', fallbackLng: false, resources: { en: { translation: bundle } }, interpolation: { escapeValue: false } });
  return renderToStaticMarkup(
    <I18nextProvider i18n={inst}>
      <DayPlannerContext.Provider value={{
        isMobile: false, isTablet: false, isLandscape: true, darkMode: false, use24HourClock: false,
        cardBg: 'bg-white', borderClass: 'border-stone-200', textPrimary: 'text-stone-900',
        textSecondary: 'text-stone-500', hoverBg: 'hover:bg-stone-100',
        tasks: [], unscheduledTasks: [], recurringTasks: [],
        setUnscheduledTasks: noop, reorderUnscheduledTasks: noop,
        openMobileEditTask: noop, scheduleTaskAtNextSlot: noop,
        formatTime: (t) => t, toggleComplete: noop, currentTime: new Date(), postponeTask: noop,
        updateTaskNotes: noop, addSubtask: noop, toggleSubtask: noop, deleteSubtask: noop, updateSubtaskTitle: noop,
      }}>
        <FeaturesContext.Provider value={{
          goals: [], projects: [project], goalsProjectsEnabled: true,
          updateProject: noop, deleteProject: noop, isVisibleForUser: () => true,
          generateAISubtasks: noop, aiSubtasksLoadingForTask: null, aiConfig: null,
        }}>
          <SyncContext.Provider value={{ loadWikiNote: null, saveWikiNote: null, openInObsidian: null }}>
            <ProjectPlanner project={project} onClose={noop} />
          </SyncContext.Provider>
        </FeaturesContext.Provider>
      </DayPlannerContext.Provider>
    </I18nextProvider>,
  );
}

describe('长期计划面板的编辑入口', () => {
  it('offers a rename control in the header', async () => {
    const html = await render();
    expect(html).toContain('data-planner-rename');
  });

  it('offers a delete control in the header', async () => {
    const html = await render();
    expect(html).toContain('data-planner-delete');
  });
});
