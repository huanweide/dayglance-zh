import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';

const runtime = vi.hoisted(() => ({
  handlers: new Map(), messages: [] as any[], supported: true,
  events:new Map(), willFail:false,
  external: vi.fn(),
}));
vi.mock('electron', () => ({
  shell: { openExternal: runtime.external },
  ipcMain: { handle: (name: string, listener: unknown) => runtime.handlers.set(name, listener) },
  powerMonitor: { on: (name: string, listener: unknown) => runtime.events.set(name, listener) },
  Notification: class extends EventEmitter {
    static isSupported() { return runtime.supported; }
    constructor(public options: unknown) { super(); runtime.messages.push(this); }
    show() { this.emit(runtime.willFail ? 'failed' : 'show'); }
  },
}));

import { installStudyAlerts } from './studyAlerts.js';
const sender = { mainFrame:{}, send:vi.fn() };
const event = {sender, senderFrame:sender.mainFrame};
const win = { isDestroyed:()=>false, webContents:sender };
const open = vi.fn();
installStudyAlerts(() => win as never, open);
const notify = runtime.handlers.get('study-alerts:send');
const sample = { kind:'evening', title:'晚间复盘', body:'还有两项' };
afterEach(() => {
  runtime.messages.length = 0;
  runtime.supported = true;
  runtime.willFail = false;
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe('桌面提醒只允许主窗口主框架', () => {
  it('系统设置只打开固定通知入口，不接受外部网址', async () => {
    const openSettings = runtime.handlers.get('study-alerts:settings');
    expect(await openSettings({ ...event, senderFrame:{} },'other')).toBe(false);
    expect(runtime.external).not.toHaveBeenCalled();
    if (process.platform !== 'win32') return;
    expect(await openSettings(event,'other')).toBe(true);
    expect(runtime.external).toHaveBeenCalledWith('ms-settings:notifications');
  });
  it('拒绝托盘、子框架和伪造参数', async () => {
    for (const e of [{ ...event, sender:{} },{ ...event, senderFrame:{} }]) {
      expect((await notify(e,sample)).ok).toBe(false);
    }
    expect((await notify(event,{ ...sample, kind:'custom' })).ok).toBe(false);
    expect((await notify(event,{ ...sample, body:'x'.repeat(5000) })).ok).toBe(false);
    expect(runtime.messages).toHaveLength(0);
  });
  it('单击通知打开复盘，恢复时重查，点击无权修改状态', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T19:00:00'));
    expect(await notify(event, sample)).toMatchObject({ok:true, shown:true});
    runtime.messages[0].emit('click');
    expect(open).toHaveBeenCalledTimes(1);
    expect(sender.send).toHaveBeenCalledWith('study-alerts:open');
    runtime.events.get('resume')();
    expect(sender.send).toHaveBeenCalledWith('study-alerts:resume');
  });
  it('系统不支持和显示失败都能区分', async () => {
    runtime.supported = false;
    expect(await notify(event,sample)).toMatchObject({ok:false, reason:'unsupported'});
    runtime.supported = true;
    runtime.willFail = true;
    expect(await notify(event,{...sample, kind:'test'})).toMatchObject({ok:false,reason:'failed'});
  });
});
