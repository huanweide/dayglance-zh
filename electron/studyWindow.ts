import { BrowserWindow, ipcMain, Notification, powerMonitor, screen } from 'electron';
import { fileURLToPath } from 'node:url';
import { studyCommand, studySnapshot, type StudyClock } from './studyProtocol.js';

import { markup } from './studyMarkup.js';
import { clockShape } from './clockShape.js';

export function registerStudyWindow(mainWindow: () => BrowserWindow | null, showMain: () => void) {
  let floating: BrowserWindow | null = null;
  let owner: BrowserWindow | null = null;
  let snapshot: StudyClock | null = null;
  let lastNotice = '';
  let position: number[] | null = null;
  let throttled: boolean | null = null;
  const send = (action: string) => {
    const main = mainWindow();
    if (main && !main.isDestroyed()) main.webContents.send('study:action', action);
  };
  const restore = () => {
    if (owner && !owner.isDestroyed() && !owner.webContents.isDestroyed() && throttled !== null) {
      owner.webContents.setBackgroundThrottling(throttled);
    }
    throttled = null;
  };
  const close = () => {
    if (!floating || floating.isDestroyed()) return;
    position = floating.getPosition();
    const win = floating;
    floating = null;
    win.destroy();
  };
  const pin = (win: BrowserWindow) => {
    if (win.isDestroyed() || floating !== win || !win.isVisible() || win.isAlwaysOnTop()) return;
    win.setAlwaysOnTop(false);
    win.setAlwaysOnTop(true, 'pop-up-menu');
  };
  const update = () => {
    if (!snapshot?.pinned) { close(); return; }
    if (floating && !floating.isDestroyed()) {
      pin(floating);
      if (!floating.webContents.isLoadingMainFrame()) floating.webContents.send('study:state',snapshot);
      return;
    }
    const width = 300, height = 164;
    const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    const x = position?.[0] ?? area.x + area.width - width - 18;
    const y = position?.[1] ?? area.y + 36;
    const work = screen.getDisplayMatching({ x,y,width,height }).workArea;
    const win = new BrowserWindow({
      width, height, x: Math.max(work.x, Math.min(x,work.x+work.width-width)),
      y: Math.max(work.y, Math.min(y,work.y+work.height-height)),
      title:'番茄钟 · 日历计划', show:false, frame:false, transparent:true,
      backgroundColor:'#00000000', hasShadow:false, thickFrame:false,
      skipTaskbar:true, resizable:false, maximizable:false, minimizable:false, fullscreenable:false,
      webPreferences: {
        sandbox:true, contextIsolation:true, nodeIntegration:false, devTools:false,
        preload:fileURLToPath(new URL('./studyPreload.cjs',import.meta.url)),
      },
    });
    floating = win;
    // 原生裁剪使圆角外的像素和点击均归还给桌面，包括透明合成失效的机器。
    const clip = () => {
      if (process.platform === 'win32' && !win.isDestroyed()) {
        const [actualWidth,actualHeight] = win.getSize();
        win.setShape(clockShape(actualWidth,actualHeight,20));
      }
    };
    clip();
    win.on('show',clip);
    win.on('resize',clip);
    win.on('moved',clip);
    win.webContents.once('did-finish-load',clip);
    win.webContents.setWindowOpenHandler(() => ({action:'deny'}));
    win.webContents.on('will-navigate', event => event.preventDefault());
    win.webContents.once('did-finish-load', () => {
      if (floating !== win || win.isDestroyed() || !snapshot?.pinned) return;
      win.webContents.send('study:state',snapshot);
      win.showInactive();
      // Windows 首次无焦点显示会重设窗口层级，等原生窗口落位后重新置顶。
      pin(win);
      for (const delay of [350,1200,2200]) setTimeout(() => pin(win), delay);
    });
    win.on('closed', () => {
      if (floating === win) { floating = null; send('unpin'); }
    });
    void win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(markup)).catch(() => {
      if (floating === win) { close(); send('unpin'); }
    });
  };
  ipcMain.on('study:publish', (event, raw: unknown) => {
    const main = mainWindow();
    if (!main || main.isDestroyed() || event.sender !== main.webContents || event.senderFrame !== main.webContents.mainFrame) return;
    const value = studySnapshot(raw);
    if (!value) return;
    if (owner !== main) {
      restore(); owner = main;
      main.once('closed', () => {
        if (owner === main) { owner = null; snapshot = null; throttled = null; close(); }
      });
      main.webContents.on('render-process-gone', () => {
        if (owner === main) { restore(); snapshot = null; close(); }
      });
    }
    // 主界面最小化后仍要及时响铃，暂停、停止后恢复客户端原有节流设置。
    if (value.running && throttled === null) {
      throttled = main.webContents.getBackgroundThrottling();
      main.webContents.setBackgroundThrottling(false);
    } else if (!value.running && throttled !== null) restore();
    snapshot = value;
    update();
    if (value.notice && value.notice !== lastNotice) {
      lastNotice = value.notice;
      if (Notification.isSupported()) {
        const end = value.phase === 'choice';
        const notice = new Notification({
          silent:true,
          title:end ? '收获一颗番茄' : '休息结束',
          body:end ? '可休息 ' + value.bank + '，也可以继续学习。' : '准备好再开始下一轮。',
        });
        notice.once('click', () => { showMain(); send('show'); });
        notice.show();
      }
    }
  });
  ipcMain.on('study:control', (event, action: unknown) => {
    if (!floating || floating.isDestroyed() || event.sender !== floating.webContents ||
        event.senderFrame !== floating.webContents.mainFrame || !studyCommand(action)) return;
    if (action === 'show') showMain();
    send(action);
  });
  const pause = () => { if (snapshot?.running) send('pause'); };
  powerMonitor.on('suspend', pause);
  powerMonitor.on('lock-screen', pause);
}
