// 点亮计划/复盘时的轻提示音：Web Audio 合成两音，不依赖任何音频文件。
// 用户可设 localStorage['day-planner-mark-sound'] = '0' 关闭；失败时静默。

let audioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function playMarkChime(kind = 'plan') {
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('day-planner-mark-sound') === '0') return;
    const audio = getAudioContext();
    if (!audio) return;
    const notes = kind === 'review' ? [784.0, 987.77] : [880.0, 1174.66];
    const now = audio.currentTime;
    notes.forEach((frequency, index) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      const start = now + index * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.055, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  } catch { /* 静默失败，不影响保存 */ }
}
