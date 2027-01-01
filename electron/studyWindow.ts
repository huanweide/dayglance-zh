import { BrowserWindow, ipcMain, Notification, powerMonitor, screen } from 'electron';
import { fileURLToPath } from 'node:url';
import { studyCommand, studySnapshot, type StudyClock } from './studyProtocol.js';

// 内容完全固定，任务名等动态值由隔离的预加载脚本写入 textContent。
const markup = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>番茄钟 · 日历计划</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:6px;user-select:none;--ink:#203832;--accent:#d64734;--paper:#fffaf0;--wash:#f2e9da;--muted:#756f67;font:12px 'Microsoft YaHei UI',sans-serif;color:var(--ink)}
body.mint{--accent:#21765b;--paper:#f4fcf5;--wash:#dfede4}
main{height:152px;border-radius:24px;padding:10px 14px 12px;background:var(--paper);border:1px solid #9e8e723d;box-shadow:0 2px 6px #38261929;-webkit-app-region:drag}
header,section,footer{display:flex;align-items:center;gap:8px}
header{height:24px}header strong{font-size:12px;letter-spacing:.09em;color:var(--accent)}
#bank{font-size:11px;color:var(--muted);margin-right:auto;font-variant-numeric:tabular-nums}
button{font:inherit;color:inherit;border:0;cursor:pointer;border-radius:14px;background:transparent;-webkit-app-region:no-drag}
button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
button:hover{filter:brightness(.94);background:var(--wash)}
header button{width:24px;height:24px;padding:0;line-height:24px;font-size:17px}
section{height:58px;gap:12px}
#time{font:700 33px/1.07 'Segoe UI',sans-serif;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
#task{font-size:11px;max-width:185px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;color:var(--muted)}
aside{height:4px;margin:5px 0 8px;background:var(--wash);border-radius:8px;overflow:hidden}
#progress{height:100%;background:var(--accent);border-radius:8px;transition:width .3s}
footer button{height:30px;flex:1;background:var(--wash);font-weight:600}
#primary{color:white;background:var(--accent);flex:1.35}
.mint .eyes{transform:scaleY(.22);transform-origin:50% 62%}
@media(prefers-color-scheme:dark){body,body.mint{--paper:#202f2b;--ink:#fffbef;--muted:#c2c8bb;--wash:#35443f}header strong{color:#ff9e89}.mint header strong{color:#94dcc2}}
</style></head><body><main>
<header><strong id="phase">专注中</strong><span id="bank"></span>
<button data-action="show" title="回到日历" aria-label="回到日历">↗</button><button data-action="unpin" title="隐藏悬浮钟" aria-label="隐藏悬浮钟">×</button></header>
<section><svg width="64" height="58" viewBox="0 0 84 74" aria-hidden="true">
<ellipse cx="42" cy="68" rx="27" ry="4" fill="#342719" opacity=".11"/>
<path d="M41 17C23 8 6 21 6 41C6 64 27 70 42 66C62 71 79 59 78 41C77 21 59 9 41 17" fill="#fa725b"/>
<path d="M11 50Q26 67 48 61Q67 60 77 42C77 60 63 70 42 66Q18 70 11 50" fill="#e25545"/>
<path d="M42 16Q48 4 61 8L51 16Q63 15 67 24Q53 25 45 21L39 30L36 22Q26 26 18 23Q22 15 34 16Q24 10 25 6Q36 5 42 16" fill="#509972"/>
<path d="M41 16Q42 8 39 5" fill="none" stroke="#306e50" stroke-width="5" stroke-linecap="round"/>
<path d="M14 35Q15 30 20 28" stroke="#ffe3ba" stroke-linecap="round" stroke-width="5" fill="none"/>
<g class="eyes" fill="#37281e"><ellipse cx="29" cy="42" rx="3" ry="4"/><ellipse cx="55" cy="42" rx="3" ry="4"/></g>
<path d="M38 47Q42 52 46 47" fill="none" stroke="#49281d" stroke-width="2.3" stroke-linecap="round"/>
<g fill="#ffb49c"><ellipse cx="21" cy="49" rx="6" ry="3"/><ellipse cx="63" cy="49" rx="6" ry="3"/></g>
</svg><div><div id="time">25:00</div><div id="task">自由专注</div></div></section>
<aside><div id="progress"></div></aside><footer><button id="primary"></button><button id="secondary"></button></footer>
</main></body></html>`;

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
      skipTaskbar:true, resizable:false, maximizable:false, minimizable:false, fullscreenable:false,
      webPreferences: {
        sandbox:true, contextIsolation:true, nodeIntegration:false, devTools:false,
        preload:fileURLToPath(new URL('./studyPreload.cjs',import.meta.url)),
      },
    });
    floating = win;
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
