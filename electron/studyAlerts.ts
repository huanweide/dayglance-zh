import { ipcMain, Notification, powerMonitor, shell } from 'electron';
import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';

const allowed = new Set(['morning', 'evening', 'soon', 'overdue', 'test']);
type Content = { kind: string; title: string; body: string };
type Result = { ok: true; shown: boolean } | { ok: false; reason: string };

function valid(value: unknown): value is Content {
  if (!value || typeof value !== 'object') return false;
  const { kind, title, body } = value as Content;
  return allowed.has(kind) && typeof title === 'string' && title.trim().length > 0 &&
    title.length <= 90 && typeof body === 'string' && body.length <= 320 &&
    !/[\u0000-\u0009\u000b-\u001f]/.test(title + body);
}

/** 主进程只接收纯文本。只唤起主窗口，点击不携带可执行动作或任务编号。 */
export function installStudyAlerts(getWindow: () => BrowserWindow | null, open: () => void) {
  const live = new Set<Notification>();
  const times: number[] = [];
  const getMain = () => {
    const win = getWindow();
    return win && !win.isDestroyed() ? win.webContents : null;
  };
  const authorized = (event: IpcMainInvokeEvent) => {
    const contents = getMain();
    return contents && event.sender === contents && event.senderFrame === contents.mainFrame;
  };
  ipcMain.handle('study-alerts:status', event => ({
    supported: Boolean(authorized(event) && Notification.isSupported()),
    settingsAvailable: process.platform === 'win32',
  }));
  ipcMain.handle('study-alerts:settings', async event => {
    if (!authorized(event) || process.platform !== 'win32') return false;
    try {
      await shell.openExternal('ms-settings:notifications');
      return true;
    } catch { return false; }
  });
  ipcMain.handle('study-alerts:send', async (event, input: unknown): Promise<Result> => {
    if (!authorized(event) || !valid(input)) return { ok:false, reason:'denied' };
    if (!Notification.isSupported()) return { ok:false, reason:'unsupported' };
    const now = Date.now();
    while (times.length && (now - times[0] >= 60_000 || times[0] > now)) times.shift();
    if (times.length >= 8) return { ok:false, reason:'throttled' };
    times.push(now);
    return new Promise<Result>(resolve => {
      // 有些桌面环境不会回报 show。只标为已提交，避免误报已显示。
      const timer = setTimeout(() => resolve({ ok:true, shown:false }), 3500);
      function finish(result: Result) {
        clearTimeout(timer);
        resolve(result);
      }
      try {
        const toast = new Notification({ title: input.title, body: input.body });
        const release = () => live.delete(toast);
        live.add(toast);
        // 个别平台不会发 close。避免通知对象在长期运行中无限增长。
        if (live.size > 32) live.delete(live.values().next().value!);
        toast.once('click', () => {
          release();
          if (!getMain()) return;
          open();
          getMain()?.send('study-alerts:open');
        });
        toast.once('show', () => finish({ ok:true, shown:true }));
        toast.once('close', release);
        toast.once('failed', () => {
          release();
          finish({ ok:false, reason:'failed' });
        });
        toast.show();
      } catch {
        finish({ ok:false, reason:'failed' });
      }
    });
  });

  const check = () => getMain()?.send('study-alerts:resume');
  powerMonitor.on('resume', check);
  powerMonitor.on('unlock-screen', check);
  // 隐藏/最小化时 Chromium 可能将页面的定时器降频，由主进程每分钟补一次。
  setInterval(check, 60_000).unref();
}
