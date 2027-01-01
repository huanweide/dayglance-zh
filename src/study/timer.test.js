import { describe, expect, it } from 'vitest';
import { freshStudy, stepStudy, readStudyDay, loadStudy, STUDY_KEY, studyDate, describeClock } from './timer.js';

it('接上计划只为恢复后的时间记账，不改旧时长，不重开轮次',()=>{
  const start=new Date(2027,0,1,10).getTime()
  const task={id:'x',date:'2027-01-01',title:'第 2 题'}
  let s=stepStudy(freshStudy(),{type:'start'},start)
  s=stepStudy(s,{type:'pause'},start+20000)
  for(const diff of [{completed:true},{date:'2027-01-02'}]){
    expect(stepStudy(s,{type:'attach',task:{...task,...diff}},start+30000).task).toBeNull()
  }
  s=stepStudy(s,{type:'attach',task},start+30000)
  expect(s.running).toBe(false)
  expect(s.task.id).toBe('x')
  s=stepStudy(s,{type:'resume'},start+50000)
  s=stepStudy(s,{type:'pause'},start+60000)
  expect(s.days[task.date].tasks[0].focusMs).toBe(10000)
  expect(s.days[task.date].focusMs).toBe(30000)
  expect(s.leftMs).toBe(25*60000-30000)
})

it('无法读取历史时禁写，不用新一轮覆盖已有记录',()=>{
  const disk={getItem(){ throw new Error('blocked') }}
  const state=loadStudy(disk)
  expect(state.readError).toBe(true)
  expect(stepStudy(state,{type:'start'})).toBe(state)
  expect(readStudyDay('2027-01-01',disk).unavailable).toBe(true)
  const broken={getItem:()=>JSON.stringify({...freshStudy(),days:{'2027-01-01':{focusMs:1500000}}})}
  expect(loadStudy(broken).readError).toBe(true)
})

const M = 60000;
const birth = new Date(2027, 0, 3, 9, 0).getTime();
const task = { id: 't', title: '电磁感应', completed: false, notes: '不应对外传递' };
const day = '2027-01-03';
function setup(start = birth) {
  let state = freshStudy(), now = start;
  const storage = { getItem: key => key === STUDY_KEY ? JSON.stringify(state) : null };
  const act = (type, ms = 0, data) => {
    now += ms;
    state = stepStudy(state, { type, task: data }, now);
    return state;
  };
  const run = (mins = 25) => { for (let i=0; i<mins; i++) act('tick', M); return state; };
  return { act, run, stats: date => readStudyDay(date ?? day, storage), reload: () => loadStudy(storage) };
}

describe('学习番茄', () => {
  it('暂停、重复暂停和跨段恢复不重复入账，停止保留零头', () => {
    const { act, stats } = setup();
    act('start', 0, task);
    act('pause', 3200);
    act('pause', M);
    act('resume', M);
    act('resume', 1300);
    const stopped = act('stop', 500);
    expect(stopped.phase).toBe('idle');
    expect(stats()).toMatchObject({ focusMs: 5000, rounds: 0, tasks: [{ id: 't', title: '电磁感应', focusMs: 5000, rounds: 0 }] });
    expect(stats().tasks[0]).not.toHaveProperty('notes');
  });
  it('推迟三次，第四轮合并长休，未点选择前时间不流逝', () => {
    const { act, run, stats } = setup();
    act('start', 0, task);
    for (let i=1; i<=4; i++) {
      const ended = run();
      expect(ended.phase).toBe('choice');
      expect(ended.bankMs).toBe((i === 4 ? 30 : i * 5) * M);
      expect(act('tick', M*20).running).toBe(false);
      if (i < 4) { act('continue'); act('continue'); }
    }
    expect(stats()).toMatchObject({ focusMs: 100*M, rounds: 4, deferredMs: 15*M });
    act('rest');
    run(9);
    act('pause', M);
    expect(act('tick', M*2).bankMs).toBe(20*M);
    act('resume');
    expect(run(20).phase).toBe('ready');
    expect(stats().restMs).toBe(30*M);
    expect(stats().tasks[0].rounds).toBe(4);
    expect(act('tick', M).bankMs).toBe(0);
  });
  it('第二轮可直接合休 10 分钟，提前结束保留待休余额', () => {
    const { act, run, stats } = setup();
    act('start'); run(); act('continue'); run();
    expect(act('rest').leftMs).toBe(10*M);
    run(4);
    expect(act('stop').bankMs).toBe(6*M);
    expect(act('rest').leftMs).toBe(6*M);
    run(6);
    expect(stats()).toMatchObject({ restMs: 10*M, deferredMs: 5*M });
  });
  it('跨午夜按实际分钟拆分，到点仅结算一次，多出的时间不计时', () => {
    const { act, run, stats } = setup(new Date(2027,0,3,23,49,30).getTime());
    act('start', 0, task);
    run(24);
    act('tick', 61_000); act('tick'); act('pause');
    expect(stats()).toMatchObject({ focusMs: 10.5*M, rounds: 0 });
    expect(stats('2027-01-04')).toMatchObject({ focusMs: 14.5*M, rounds: 1 });
    expect(stats('2027-01-04').tasks[0].rounds).toBe(1);
  });
  it('重开默认暂停，休眠跳时及系统回拨不赠送学习分钟', () => {
    const { act, run, stats, reload } = setup();
    act('start'); run(3);
    expect(reload()).toMatchObject({ running: false, leftMs: 22*M });
    expect(act('tick', 10*M).running).toBe(false);
    act('resume');
    expect(act('tick', -10*M).running).toBe(false);
    expect(stats().focusMs).toBe(3*M);
  });
  it('重复开工不能替换原任务，悬浮窗快照不携带原始任务对象', () => {
    const { act } = setup();
    act('start',0,task);
    const state = act('start',1000,{id:'other',title:'另一项'});
    expect(state.task).toEqual({ id: 't', title: '电磁感应' });
    expect(describeClock(state)).toMatchObject({ title: '专注学习', time:'24:59', phase:'focus', running:true });
    expect(describeClock(state)).not.toHaveProperty('days');
  });
  it('损坏或不可用的存储可安全降级', () => {
    expect(studyDate(new Date(2027,0,3))).toBe(day);
    expect(readStudyDay(day,{getItem:()=>'{'})).toEqual({date:day,focusMs:0,rounds:0,restMs:0,deferredMs:0,tasks:[],unavailable:true});
    expect(loadStudy({getItem:()=>{throw Error('privacy')}}).phase).toBe('idle');
    expect(loadStudy({getItem:()=>'{"v":1,"phase":"focus","leftMs":-1}'}).phase).toBe('idle');
  });
});
