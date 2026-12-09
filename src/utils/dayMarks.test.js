import { describe, expect, it } from 'vitest';
import { getDayMarkText, hasDayMark, setDayMark, shouldCelebrate } from './dayMarks.js';

describe('每日计划/复盘标记', () => {
  it('写入后能读到并判定为已写', () => {
    const store = setDayMark({}, '2026-12-08', '复习线性代数');
    expect(getDayMarkText(store, '2026-12-08')).toBe('复习线性代数');
    expect(hasDayMark(store, '2026-12-08')).toBe(true);
  });

  it('清空或全空白等于删除这一天', () => {
    const filled = setDayMark({}, '2026-12-08', '写点什么');
    expect(setDayMark(filled, '2026-12-08', '')).toEqual({});
    expect(setDayMark(filled, '2026-12-08', '   ')).toEqual({});
    expect(hasDayMark({}, '2026-12-08')).toBe(false);
  });

  it('不修改原对象，其他日期不受影响', () => {
    const base = setDayMark({}, '2026-12-07', '旧计划');
    const next = setDayMark(base, '2026-12-08', '新计划');
    expect(getDayMarkText(base, '2026-12-08')).toBe('');
    expect(getDayMarkText(next, '2026-12-07')).toBe('旧计划');
    expect(getDayMarkText(next, '2026-12-08')).toBe('新计划');
  });

  it('空日期安全返回原对象', () => {
    const base = { '2026-12-08': { text: 'a' } };
    expect(setDayMark(base, '', 'x')).toEqual(base);
    expect(getDayMarkText(null, '2026-12-08')).toBe('');
  });

  it('文本会去掉首尾空白', () => {
    const store = setDayMark({}, '2026-12-08', '  大物考试  ');
    expect(getDayMarkText(store, '2026-12-08')).toBe('大物考试');
  });

  it('只有第一次写出内容才触发点亮', () => {
    expect(shouldCelebrate('', '复习大物')).toBe(true);
    expect(shouldCelebrate('   ', '复习大物')).toBe(true);
    expect(shouldCelebrate('复习大物', '复习大物，再刷一套')).toBe(false);
    expect(shouldCelebrate('复习大物', '')).toBe(false);
    expect(shouldCelebrate('', '   ')).toBe(false);
  });
});
