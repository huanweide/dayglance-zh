const actions = new Set(['start','pause','resume','rest','continue','stop','finish','unpin','show']);
export const studyCommand = (v: unknown): v is string => typeof v === 'string' && actions.has(v);
const isClock = (v: unknown): v is string => typeof v === 'string' && /^\d{2,9}:[0-5]\d$/.test(v);

export function studySnapshot(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const { phase, running, pinned, time, bank, progress, title, notice, mode } = value as Record<string,unknown>;
  if (mode !== undefined && mode !== 'classic' && mode !== 'flow' && mode !== 'block') return null;
  if (typeof phase !== 'string' || !['idle','focus','break','choice','ready'].includes(phase) ||
      typeof running !== 'boolean' || typeof pinned !== 'boolean' || !isClock(time) || !isClock(bank) ||
      typeof progress !== 'number' || !(progress >= 0 && progress <= 1) ||
      typeof title !== 'string' || title.length > 160 ||
      typeof notice !== 'string' || !/^(?:(?:choice|ready)-\d{1,17})?$/.test(notice)) return null;
  return {phase,running,pinned,time,bank,progress,title,notice,mode};
}
export type StudyClock = NonNullable<ReturnType<typeof studySnapshot>>;
