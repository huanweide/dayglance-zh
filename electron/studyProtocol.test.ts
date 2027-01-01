import { describe, it, expect } from 'vitest';
import { studySnapshot, studyCommand } from './studyProtocol.js';

const state = { phase:'focus', running:true, pinned:true, time:'24:59', bank:'00:00', progress:0.001, title:'物理', notice:'' };
describe('浮窗只接收最小快照', () => {
  it('忽略旧版便签投送字段，不打断读秒',()=>{
    expect(studySnapshot({...state,hint:'旧记录',stuck:'私密'})).toEqual(state)
    for(const hint of [false, {}, '多\n行', '长'.repeat(65)]) expect(studySnapshot({...state,hint})).toEqual(state)
  })
  it('透传心流、分段和安全结束命令，拒绝未知模式',()=>{
    expect(studySnapshot({...state,mode:'flow'})?.mode).toBe('flow')
    expect(studySnapshot({...state,mode:'block'})?.mode).toBe('block')
    expect(studyCommand('finish')).toBe(true)
    expect(studySnapshot({...state,mode:'anything'})).toBeNull()
  })
  it('移除额外字段', () => {
    expect(studySnapshot({...state,notes:'private',tasks:[{id:1}]})).toEqual(state);
  });
  it('拒绝无效的时间、进度和阶段', () => {
    for (const faulty of [{time:'-1:23'},{time:'24:76'},{phase:'write'},{progress:Infinity},{running:1},{title:{}},{notice:'<x>'}])
      expect(studySnapshot({...state,...faulty})).toBeNull();
  });
  it('只有已列出的命令可用，拒绝请求原始任务或网络', () => {
    expect(studyCommand('rest')).toBe(true);
    for (const word of ['complete','openExternal','readTasks','constructor',null,{}]) expect(studyCommand(word)).toBe(false);
  });
});
