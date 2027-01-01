import { collectStudyAlerts } from './schedule.js';

const keepMs = 4 * 86400000;

export function recentNotices(input, now) {
  const records = new Map();
  for (const {kind,at,status} of Object.values(validReceipts(input, now))) {
    if (!['morning','evening','soon','overdue'].includes(kind) ||
        !['pending','sent','shown','failed'].includes(status) || at > now) continue;
    const key = [kind,at,status].join('/');
    const record = records.get(key) ?? {kind,at,status,count:0};
    record.count++;
    records.set(key, record);
  }
  return [...records.values()].sort((a,b) => b.at-a.at).slice(0,5);
}
export function validReceipts(input, now) {
  if (!input || typeof input !== 'object') return {};
  return Object.fromEntries(Object.entries(input).filter(([,receipt]) =>
    Number.isFinite(receipt?.at) && Math.abs(now - receipt.at) <= keepMs));
}

// 在系统调用之前写入保留标记。唤醒与定时轮询可能同时发生，异步返回前不能重复提交。
export function makeDispatcher({ read, write, send }) {
  return async function dispatch(input) {
    const now = input.now.getTime();
    const receipts = validReceipts(read(), now);
    const alerts = collectStudyAlerts({ ...input, seen:new Set(Object.keys(receipts)) });
    if (!alerts.length) return [];
    const save = (alert, status) => {
      for (const key of alert.keys) receipts[key] = { at:now, kind:alert.kind, status };
    };
    for (const alert of alerts) save(alert, 'pending');
    if (!write(receipts)) return [{ ok:false, reason:'storage' }];
    return Promise.all(alerts.map(async alert => {
      const { kind, title, body } = alert;
      let result;
      try { result = await send({ kind, title, body }); } catch {}
      if (!result?.ok) result = { ok:false, reason:result?.reason || 'failed' };
      // 只回写本次占用的键，保留其他任务异步产生的回执。
      const latest = validReceipts(read(), now);
      for (const key of alert.keys) {
        if (latest[key]?.at !== now) continue;
        latest[key].status = result.ok ? (result.shown ? 'shown' : 'sent') : 'failed';
      }
      write(latest);
      return result;
    }));
  };
}
