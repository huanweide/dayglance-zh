// @vitest-environment jsdom

import { describe, it, expect, beforeEach } from 'vitest';
import { summarizeCompletions, logCompletion, revertCompletion, completionTotals } from './completionLog.js';

const e = (taskId, at, revert = false) => ({ taskId, at, revert });

describe('summarizeCompletions', () => {
  it('counts completions by month and year', () => {
    const s = summarizeCompletions([
      e('a', '2026-12-01T10:00:00.000Z'),
      e('b', '2026-12-02T10:00:00.000Z'),
      e('c', '2026-11-02T10:00:00.000Z'),
    ]);
    expect(s.all).toBe(3);
    expect(s.byMonth['2026-12']).toBe(2);
    expect(s.byYear['2026']).toBe(3);
  });

  it('lets a revert cancel the most recent completion of the same task', () => {
    const s = summarizeCompletions([
      e('a', '2026-12-01T10:00:00.000Z'),
      e('a', '2026-12-02T10:00:00.000Z'),
      e('a', '2026-12-02T11:00:00.000Z', true),
    ]);
    expect(s.all).toBe(1);
    expect(s.byMonth['2026-12']).toBe(1);
  });

  it('ignores a revert with nothing to cancel', () => {
    expect(summarizeCompletions([e('x', '2026-12-01T10:00:00.000Z', true)]).all).toBe(0);
  });
});

describe('completionTotals', () => {
  beforeEach(() => localStorage.clear());

  it('logs and reads back this month and this year', () => {
    logCompletion({ id: 't1', title: 'A' }, new Date('2026-12-12T10:00:00.000Z'));
    logCompletion({ id: 't2', title: 'B' }, new Date('2026-12-12T11:00:00.000Z'));
    const t = completionTotals(new Date('2026-12-12T12:00:00.000Z'));
    expect(t.thisMonth).toBe(2);
    expect(t.thisYear).toBe(2);
  });

  it('subtracts a revert', () => {
    logCompletion({ id: 't1' }, new Date('2026-12-12T10:00:00.000Z'));
    revertCompletion('t1', new Date('2026-12-12T10:05:00.000Z'));
    expect(completionTotals(new Date('2026-12-12T12:00:00.000Z')).thisMonth).toBe(0);
  });
});
