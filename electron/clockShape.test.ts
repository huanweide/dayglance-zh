import { describe, expect, it } from 'vitest'
import { clockShape } from './clockShape.js'

describe('悬浮钟原生区域',()=>{
  it.each([1,1.25,1.5,2])('缩放 %s 下四角穿透，四边中心和内容可点击',scale=>{
    const w=300*scale,h=164*scale,r=20*scale
    const rects=clockShape(w,h,r)
    const hit=(a:number,b:number)=>rects.some(({x,y,width,height})=>a>=x&&a<x+width&&b>=y&&b<y+height)
    for(const x of [0,w-1]) for(const y of [0,h-1]) expect(hit(x,y)).toBe(false)
    for(let y=0;y<h;y++)expect(hit(w/2,y)).toBe(true)
    for(let x=0;x<w;x++)expect(hit(x,h/2)).toBe(true)
    expect(rects.every(p=>p.width>0&&p.height>0&&p.x>=0&&p.y>=0&&p.x+p.width<=w&&p.y+p.height<=h)).toBe(true)
  })
})
