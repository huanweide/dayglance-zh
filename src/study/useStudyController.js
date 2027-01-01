import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { readNote, recordKey } from './returnHint.js';
import { describeClock, loadStudy, stepStudy, STUDY_KEY } from './timer.js';
import { prepareCue, playCue } from './studyCue.js';


export function useStudyController({ selected, pending, onOpen, setImmersive }) {
  const [state, setState] = useState(loadStudy);
  const [goalDraft,setGoalDraft]=useState('');
  const goalRef=useRef('');
  const changeGoal=value=>{goalRef.current=value; setGoalDraft(value);};
  const [unsaved, setUnsaved] = useState(false);
  const [cue,setCue] = useState('');
  const audio = useRef(null);
  const cueTimer = useRef(null);
  const live = useRef(state);
  const checkpoint = useRef(0);
  const selection = useRef(selected);
  const plans = useRef(pending);
  plans.current = pending;
  const open = useRef(onOpen);
  selection.current = selected;
  open.current = onOpen;
  const bridge = globalThis.window?.electronAPI?.study;
  const [drafts, setDrafts] = useState(() => new Map());
  const noteKey = recordKey(state.phase === 'idle' ? selected : state.task);
  const note = useMemo(() => drafts.get(noteKey) ?? readNote(noteKey), [drafts,noteKey]);
  const noteFailed = drafts.has(noteKey);
  const saveNote = next => {
    const pending = new Map(drafts);
    try {
      globalThis.localStorage.setItem(noteKey,JSON.stringify(next));
      pending.delete(noteKey);
    } catch {
      // 未保存的文字只留在本次会话。暂停、换科和浮窗控制不丢稿。
      pending.set(noteKey,next);
    }
    setDrafts(pending);
  };
  useEffect(() => {
    bridge?.publish(describeClock(state));
  }, [bridge,state]);

  const send = useCallback((type, task) => {
    const now = Date.now();
    const previous = live.current;
    let next = stepStudy(previous, { type, task, goal:goalRef.current }, now);
    if (next === previous) return;
    if (bridge && type === 'start' && !['focus','break'].includes(previous.phase)) {
      next = { ...next, pinned: true };
    }
    if(type==='start' && next.phase==='focus'){goalRef.current=''; setGoalDraft('');}
    live.current = next;
    setState(next);
    if (next.sound && ['start','resume','continue','rest'].includes(type)) prepareCue(audio);
    if (type==='sound' && next.sound) playCue(audio);
    if (next.notice && next.notice !== previous.notice) {
      if (next.sound) playCue(audio,next.phase);
      setCue(next.phase);
      clearTimeout(cueTimer.current);
      cueTimer.current=setTimeout(()=>setCue(''),1600);
    } else if (!next.notice && previous.notice) setCue('');
    // 先保存再发送显示状态，暂停、切阶段与退出都不等下次定时保存。
    if (type !== 'tick' || !next.running || now - checkpoint.current >= 5000) {
      try {
        globalThis.localStorage.setItem(STUDY_KEY, JSON.stringify(next));
        checkpoint.current = now;
        setUnsaved(false);
        window.dispatchEvent(new CustomEvent('study:change'));
      } catch { setUnsaved(true); }
    }
  }, [bridge]);

  useEffect(() => {
    const show = () => open.current?.();
    const start = (event) => {
      const requested = event.detail?.task;
      const before = live.current;
      if (requested && !requested.completed && before.phase==='focus' && !before.running) {
        const matches = plans.current.filter(t=>t.id===requested.id && t.date===requested.date && t.title===requested.title);
        if (matches.length===1) {
          if (!before.task) send('attach',matches[0]);
          const linked = live.current.task;
          if (linked && linked.id===requested.id && linked.date===requested.date && linked.title===requested.title) {
            send('resume');
            if (bridge) send('pin'); else show();
            return;
          }
        }
      }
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
      else if (['pause','resume','rest','stop','finish','continue','unpin'].includes(action)) send(action);
    });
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

  useEffect(()=>()=> {
    clearTimeout(cueTimer.current);
    audio.current?.close?.().catch(()=>{});
  },[]);
  return {state,send,goalDraft,changeGoal,unsaved,cue,noteKey,note,noteFailed,saveNote,
    preview:()=>playCue(audio,state.phase==='break'?'ready':'choice'),desktop:Boolean(bridge)};
}
