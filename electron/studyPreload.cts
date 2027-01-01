// 独立沙盒预加载，静态页面无脚本且没有主窗口的 API。
import type { StudyClock } from './studyProtocol.js';
const { ipcRenderer }: typeof import('electron') = require('electron');

window.addEventListener('DOMContentLoaded', () => {
  const node = (id: string) => document.getElementById(id)!;
  const button = (id: string, label: string, action: string) => {
    const el = node(id);
    el.textContent = label;
    el.hidden = !label;
    el.dataset.action = action;
  };
  document.addEventListener('click', event => {
    const b = (event.target as Element).closest('button');
    if (b?.dataset.action) ipcRenderer.send('study:control',b.dataset.action);
  });
  ipcRenderer.on('study:state', (_, state: StudyClock) => {
    const { phase, time, running, bank, title, progress } = state;
    const timed = phase === 'focus' || phase === 'break';
    const breakTime = phase === 'break';
    const canRest = bank !== '00:00';
    document.body.classList.toggle('mint',breakTime || phase === 'ready');
    node('time').textContent = time;
    node('progress').style.width = 100 * progress + '%';
    node('task').textContent = title;
    node('task').title = title;
    node('phase').textContent = timed
      ? (running ? (breakTime ? '休息中' : '专注中') : '已暂停')
      : phase === 'choice' ? '收获番茄' : phase === 'ready' ? '休息结束' : '准备好啦';
    node('bank').textContent = !breakTime && canRest ? '可休 ' + bank : '';
    if (timed) {
      button('primary',running ? '暂停' : '继续',running ? 'pause' : 'resume');
      button('secondary','结束','stop');
    } else {
      button('primary',canRest ? '休息 ' + bank : '开始专注',canRest ? 'rest' : phase === 'idle' ? 'start' : 'continue');
      button('secondary',canRest ? '继续学习' : '收起',canRest ? (phase === 'idle' ? 'start' : 'continue') : 'unpin');
    }
  });
});
