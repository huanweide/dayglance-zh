import { useCallback, useEffect, useRef, useState } from 'react';
import { describeClock, loadStudy, stepStudy, STUDY_KEY } from './timer.js';

export function useStudyController({ selected, onOpen, setImmersive }) {
  const [state, setState] = useState(loadStudy);
  const [unsaved, setUnsaved] = useState(false);
  const live = useRef(state);
  const checkpoint = useRef(0);
  const selection = useRef(selected);
  const open = useRef(onOpen);
  selection.current = selected;
  open.current = onOpen;
  const bridge = globalThis.window?.electronAPI?.study;

  const send = useCallback((type, task) => {
    const now = Date.now();
    const previous = live.current;
    let next = stepStudy(previous, { type, task }, now);
    if (next === previous) return;
    if (bridge && type === 'start' && !['focus','break'].includes(previous.phase)) {
      next = { ...next, pinned: true };
    }
    live.current = next;
    setState(next);
    // 先保存再发送显示状态，暂停、切阶段与退出都不等下次定时保存。
    if (type !== 'tick' || !next.running || now - checkpoint.current >= 5000) {
      try {
        globalThis.localStorage.setItem(STUDY_KEY, JSON.stringify(next));
        checkpoint.current = now;
        setUnsaved(false);
        window.dispatchEvent(new CustomEvent('study:change'));
      } catch { setUnsaved(true); }
    }
    bridge?.publish(describeClock(next));
  }, [bridge]);

  useEffect(() => {
    const show = () => open.current?.();
    const start = (event) => {
      if (event.detail?.task?.completed || ['focus','break'].includes(live.current.phase)) {
        show();
        return;
      }
      send('start', event.detail?.task ?? selection.current);
      if (!bridge) show();
    };
    const pin = () => bridge ? send('pin') : show();
    const immerse = () => setImmersive(true);
    const leave = () => { if (live.current.running) send('pause'); };
    const unsubscribe = bridge?.onAction(action => {
      if (action === 'show') show();
      else if (action === 'start') start({});
      else if (['pause','resume','rest','stop','continue','unpin'].includes(action)) send(action);
    });
    bridge?.publish(describeClock(live.current));
    window.addEventListener('study:start', start);
    window.addEventListener('study:open', pin);
    window.addEventListener('study:immerse', immerse);
    window.addEventListener('pagehide',leave);
    return () => {
      window.removeEventListener('study:start', start);
      window.removeEventListener('study:open', pin);
      window.removeEventListener('study:immerse', immerse);
      window.removeEventListener('pagehide',leave);
      unsubscribe?.();
    };
  }, [bridge,send,setImmersive]);

  useEffect(() => {
    if (!state.running) return;
    const id = setInterval(() => send('tick'), 1000);
    return () => clearInterval(id);
  }, [state.running,send]);

  return {state,send,unsaved,desktop:Boolean(bridge)};
}
