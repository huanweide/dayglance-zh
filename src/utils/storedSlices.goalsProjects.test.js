import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readGoalsProjectsEnabled } from './storedSlices.js';

const ENABLED_KEY = 'day-planner-goals-projects-enabled';
const GOALS_KEY = 'day-planner-goals';
const PROJECTS_KEY = 'day-planner-projects';

let values;

beforeEach(() => {
  values = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('readGoalsProjectsEnabled', () => {
  it('defaults to enabled for a new install with no stored preference or data', () => {
    expect(readGoalsProjectsEnabled()).toBe(true);
  });

  it('keeps an explicit false even when goals or projects already exist', () => {
    values.set(ENABLED_KEY, 'false');
    values.set(GOALS_KEY, JSON.stringify([{ id: 'g1' }]));
    values.set(PROJECTS_KEY, JSON.stringify([{ id: 'p1' }]));
    expect(readGoalsProjectsEnabled()).toBe(false);
  });

  it('keeps an explicit true with no existing data', () => {
    values.set(ENABLED_KEY, 'true');
    expect(readGoalsProjectsEnabled()).toBe(true);
  });

  it('enables automatically when goals or projects already exist without a preference', () => {
    values.set(GOALS_KEY, '[]');
    values.set(PROJECTS_KEY, JSON.stringify([{ id: 'p1' }]));
    expect(readGoalsProjectsEnabled()).toBe(true);

    values.delete(PROJECTS_KEY);
    values.set(GOALS_KEY, JSON.stringify([{ id: 'g1' }]));
    expect(readGoalsProjectsEnabled()).toBe(true);
  });
});
