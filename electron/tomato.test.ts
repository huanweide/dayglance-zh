import {describe,expect,it} from 'vitest'
import {tomatoSvg} from './tomato.js'
import {markup} from './studyMarkup.js'
import {readFileSync} from 'node:fs'

describe('番茄视觉资源',()=>{
  it.each(['awake','rest','joy'] as const)('应用中的 %s 与图标源一致',mood=>{
    const svg=tomatoSvg(128,mood)
    expect(svg).not.toMatch(/<script|<image|foreignObject|onload=/)
    expect(svg).toContain('data-tomato="'+mood+'"')
    expect(readFileSync('public/tomato-'+mood+'.svg','utf8').trim()).toBe(svg)
  })
  it('浮窗各状态可切换，保留脚本隔离',()=>{
    expect(markup).toContain(tomatoSvg(64,'live'))
    expect(markup).toContain("default-src 'none'")
    for(const face of ['eyes','sleep','joy'])expect(markup).toContain('class="'+face+'"')
  })
  it('应用和托盘的高清及小尺寸图标可用',()=>{
    for(const px of [16,20,24,32,40,48])expect(tomatoSvg(px)).toContain('data-tomato')
    const ico=readFileSync('public/icon.ico')
    expect(ico.readUInt16LE(2)).toBe(1)
    const sizes=Array.from({length:ico.readUInt16LE(4)},(_,i)=>ico[6+i*16]||256)
    expect(sizes).toEqual(expect.arrayContaining([16,32,48,128,256]))
  })
})
