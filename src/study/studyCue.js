// 用应用现有的 Web Audio 环境在本地发出一次短提示，不请求网络或麦克风。
export function prepareCue(ref) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    if (!ref.current || ref.current.state === 'closed') ref.current = new Audio();
    if (ref.current.state === 'suspended') ref.current.resume().catch(() => {});
    return ref.current;
  } catch { return null; }
}

export function playCue(ref, phase = 'choice') {
  try {
    const audio = prepareCue(ref);
    if (!audio) return;
    const now = audio.currentTime + 0.012;
    const rest = phase === 'ready';
    // 同一次敲击的基音和非整数倍余音，短促起音、缓慢衰减。
    const partials = rest ? [[476,702,0.088,0.54],[1180,1310,0.018,0.24]] :
      [[975,940,0.084,0.85],[2250,2230,0.021,0.42],[3280,3190,0.009,0.23]];
    for (const [from,to,level,tail] of partials) {
      const oscillator = audio.createOscillator();
      const envelope = audio.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(from,now);
      oscillator.frequency.exponentialRampToValueAtTime(to,now+(rest ? .105 : .055));
      envelope.gain.setValueAtTime(.00001,now);
      envelope.gain.exponentialRampToValueAtTime(level,now+.012);
      envelope.gain.exponentialRampToValueAtTime(.00001,now+tail);
      oscillator.connect(envelope);
      envelope.connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now+tail+.01);
    }
  } catch { /* 设备不可用时保留动效和计时。 */ }
}
