import { describe, expect, it } from 'vitest';
import { planCreateTask } from './mcpCreateArgs.js';
import { handleMcpWrite } from '../src/utils/mcpWriteModel.js';
import { tasksForDailyPlanDate } from '../src/utils/dailyTaskPlan.js';
import { toBlock } from '@glance-apps/dayglance-mcp/model';

const date = '2027-01-01';
const args = { title: '温习光学', start: date, all_day: true, priority: 3 };

describe('MCP 每日清单', () => {
  it('写入与手工录入共用一份计划，能读回优先级、重放并标记完成', () => {
    const plan = planCreateTask(args, 'Asia/Shanghai');
    expect(plan.ok).toBe(true);
    if (!plan.ok) throw new Error(plan.message);
    const state = { tasks: [], unscheduledTasks: [] };
    const setters = {
      setTasks: (tasks) => { state.tasks = tasks; },
      setUnscheduledTasks: (tasks) => { state.unscheduledTasks = tasks; },
    };
    const create = {method:'create_task', params:{taskId:'t1', ...plan.plan}};
    const r = handleMcpWrite(state, setters, create);
    expect(r.data.block).toMatchObject({ id:'t1', date, all_day:true, priority:3 });
    expect(tasksForDailyPlanDate(state.tasks, date)).toHaveLength(1);
    expect(state.tasks[0]).toMatchObject({startTime:null, duration:0});
    expect(handleMcpWrite(state, setters, create).data.replayed).toBe(true);
    expect(state.tasks.length).toBe(1);
    for (const mismatch of [{expectedTitle:'英语听力', expectedDate:date}, {expectedTitle:args.title, expectedDate:'2027-01-02'}]) {
      expect(handleMcpWrite(state, setters, { method:'set_completion', params:{taskId:'t1',completed:true,...mismatch} }).ok).toBe(false);
      expect(state.tasks[0].completed).toBe(false);
    }
    expect(handleMcpWrite(state, setters, { method:'set_completion', params:{taskId:'t1',completed:true} }).ok).toBe(true);
    expect(toBlock(state.tasks[0])).toMatchObject({completed:true,priority:3});
  });
  it('全天清单不可混入计划时长、收件箱截止日、重复任务和非法优先级', () => {
    for (const extra of [{duration_minutes:25},{deadline:date},{repeat:{frequency:'daily'}},{priority:0},{priority:4},{all_day:false,start:date+' 16:00'}]) {
      expect(planCreateTask({...args, ...extra},'Asia/Shanghai').ok).toBe(false);
    }
  });
  it('只完成重复计划指定的那一天，收件箱改期后拒绝旧请求', () => {
    const state = {
      tasks: [], unscheduledTasks: [{ id: 'old', title: '英语', deadline: '2027-01-03', completed:false }],
      recurringTasks: [{ id:'r1', title:'听力', completedDates:[], recurrence:{type:'daily', startDate:'2026-01-01'} }],
      isVisibleForUser: () => true,
    };
    const setters = {
      setRecurringTasks: rows => { state.recurringTasks = rows; },
      setUnscheduledTasks: rows => { state.unscheduledTasks = rows; },
    };
    const invoke = params => handleMcpWrite(state, setters, {method:'set_completion',params:{completed:true,...params}});
    expect(invoke({taskId:'old',expectedTitle:'英语',expectedDeadline:date}).ok).toBe(false);
    expect(state.unscheduledTasks[0].completed).toBe(false);
    expect(invoke({taskId:'recurring-r1-'+date,expectedTitle:'听力',expectedDate:date}).ok).toBe(true);
    expect(state.recurringTasks[0].completedDates).toEqual([date]);
  });
});
