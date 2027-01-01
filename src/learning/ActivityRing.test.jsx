import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {ringLayout} from './ringLayout.js'
import ActivityRing from './ActivityRing.jsx'

function render(parts) {
  return renderToStaticMarkup(<ActivityRing todayMs={3600000}
    data={{label:'本周',parts,focusMs:parts.reduce((s,p)=>s+p.ms,0)}}/>)
}
it('初始画面每个扇区直连活动名，不用鼠标查图例',()=>{
  const html=render([{name:'高等数学',ms:2400000},{name:'大学物理',ms:1200000}])
  expect(html.match(/<polyline /g)).toHaveLength(2)
  expect(html.match(/data-activity-label=/g)).toHaveLength(2)
  expect(html).toContain('高等数学')
  expect(html).toContain('大学物理')
  expect(html).toContain('40 分钟')
  expect(html).toContain('今天专注')
})
it('单个活动也有折线，空数据不画假活动，长名称按纯文本渲染',()=>{
  expect(render([])).not.toContain('<polyline')
  const html=render([{name:'<写作> / 英语',ms:900}])
  expect(html.match(/<polyline /g)).toHaveLength(1)
  expect(html).toContain('&lt;写作&gt;')
  expect(html).not.toMatch(/NaN|Infinity/)
})

it.each([270,338,520,842])('宽度 %s 下等分也有折角；密集标签不遮挡',width=>{
  for(const weights of [[1,1],[48,32,25,15,10],[99,1,1,1,1,1,1],Array.from({length:18},()=>1)]){
    const total=weights.reduce((a,b)=>a+b,0)
    let angle=-Math.PI/2
    const slices=weights.map(w=>{const a=angle;angle+=Math.PI*2*w/total;return {a,b:angle}})
    const {labels,height}=ringLayout(width,slices,weights.map((_,i)=>i===3?120:49))
    for(const p of labels){
      expect(p.top).toBeGreaterThanOrEqual(0)
      expect(p.top+p.h).toBeLessThanOrEqual(height)
      expect(p.points[0][1]).not.toBe(p.points[1][1])
      expect(p.points[1][1]).toBe(p.points[2][1])
      for(const q of labels)if(p.side===q.side&&p.index!==q.index)expect(p.top+p.h<=q.top||q.top+q.h<=p.top).toBe(true)
    }
  }
})
