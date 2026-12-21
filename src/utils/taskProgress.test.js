import { describe, it, expect } from 'vitest';
import { taskProgress } from './taskProgress.js';

const at = (iso) => new Date(iso);

describe('taskProgress', () => {
  it('counts completed subtasks', () => {
    const p = taskProgress({ subtasks: [{ completed: true }, { completed: false }, { completed: true }] });
    expect(p.done).toBe(2);
    expect(p.total).toBe(3);
    expect(p.completionPct).toBe(67);
    expect(p.remainingPct).toBeNull();
  });

  it('treats a completed task without subtasks as fully done', () => {
    expect(taskProgress({ completed: true }).completionPct).toBe(100);
  });

  it('measures remaining time of a timed block', () => {
    const task = { date: '2026-12-12', startTime: '10:00', duration: 60 };
    const p = taskProgress(task, at('2026-12-12T10:30:00'));
    expect(p.remainingPct).toBe(50);
  });

  it('is 100% remaining before the block starts and 0% after it ends', () => {
    const task = { date: '2026-12-12', startTime: '10:00', duration: 60 };
    expect(taskProgress(task, at('2026-12-12T09:00:00')).remainingPct).toBe(100);
    expect(taskProgress(task, at('2026-12-12T12:00:00')).remainingPct).toBe(0);
  });

  it('has no time progress for all-day tasks', () => {
    const p = taskProgress({ date: '2026-12-12', startTime: '00:00', duration: 60, isAllDay: true });
    expect(p.remainingPct).toBeNull();
  });
});
