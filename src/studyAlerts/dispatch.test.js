import { describe, expect, it, vi } from 'vitest';
import { makeDispatcher } from './dispatch.js';

function setup(success = true) {
  let saved = {};
  return {
    read: () => saved,
    write: value => { if (success) saved = value; return success; },
    send: vi.fn(async () => ({ok:true,shown:true})),
  };
}
const now = new Date('2027-01-01T08:00:00');
const input = { now, tasks:[{ id: 'plan', title:'预习', date:'2027-01-01', isAllDay:true }] };

describe('提醒发送锁与本地回执', () => {
  it('同一时段并发、重挂载和重启只有一次投递', async () => {
    const dep = setup();
    const dispatch = makeDispatcher(dep);
    await Promise.all([dispatch(input),dispatch(input),makeDispatcher(dep)(input)]);
    await makeDispatcher(dep)(input);
    expect(dep.send).toHaveBeenCalledTimes(1);
    expect(dep.send.mock.calls[0][0]).not.toHaveProperty('keys');
    expect(JSON.stringify(dep.read())).not.toContain('预习');
  });
  it('系统拒绝后保留失败回执，不因轮询循环打扰', async () => {
    const dep = setup();
    dep.send.mockRejectedValueOnce(new Error('unavailable'));
    const dispatch = makeDispatcher(dep);
    expect((await dispatch(input))[0]).toMatchObject({ok:false});
    await dispatch(input);
    expect(dep.send).toHaveBeenCalledTimes(1);
  });
  it('存储出错不向系统重复发出不可追溯的提醒', async () => {
    const dep = setup(false);
    const [result] = await makeDispatcher(dep)(input);
    expect(result.reason).toBe('storage');
    expect(dep.send).not.toHaveBeenCalled();
  });
});
