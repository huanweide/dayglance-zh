#!/usr/bin/env node
// 生成桌面、浏览器、主面板和系统托盘资源。Node 24 + Playwright，默认使用 Edge。
import {tomatoSvg} from '../electron/tomato.ts'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'electron/resources/tray')

export const TRAY_SIZES = [16, 20, 24, 32, 40, 48]
export const trayMarkSvg = size=>tomatoSvg(size)

/** An .ico holding each PNG as is (Vista and later read PNG entries). */
export function icoFromPngs(images) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // 1 = icon
  header.writeUInt16LE(images.length, 4)
  const dir = Buffer.alloc(16 * images.length)
  let offset = 6 + dir.length
  images.forEach(({ size, png }, i) => {
    const e = i * 16
    dir.writeUInt8(size >= 256 ? 0 : size, e)
    dir.writeUInt8(size >= 256 ? 0 : size, e + 1)
    dir.writeUInt8(0, e + 2) // palette
    dir.writeUInt8(0, e + 3) // reserved
    dir.writeUInt16LE(1, e + 4) // planes
    dir.writeUInt16LE(32, e + 6) // bits per pixel
    dir.writeUInt32LE(png.length, e + 8)
    dir.writeUInt32LE(offset, e + 12)
    offset += png.length
  })
  return Buffer.concat([header, dir, ...images.map((i) => i.png)])
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { chromium } = createRequire(import.meta.url)('playwright')
  fs.mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath:process.env.CHROMIUM_PATH } : { channel:'msedge' })
  try {
    const page = await browser.newPage({deviceScaleFactor:1})
    const out = (name,data)=>fs.writeFileSync(path.join(root,'public',name),data)
    const render=async(size,mask=false)=>{
      await page.setContent('<!doctype html><style>body{margin:0}svg{display:block}</style>'+tomatoSvg(size,'awake',mask))
      return await page.locator('svg').screenshot({omitBackground:true})
    }
    for(const mood of ['awake','rest','joy'])out('tomato-'+mood+'.svg',tomatoSvg(128,mood)+'\n')
    const images=new Map()
    for(const size of [16,20,24,32,40,48,64,96,128,144,192,256,512,1024])images.set(size,await render(size))
    const ico=sizes=>icoFromPngs(sizes.map(size=>({size,png:images.get(size)})))
    for(const size of TRAY_SIZES)fs.writeFileSync(path.join(outDir,'tray-'+size+'.png'),images.get(size))
    fs.writeFileSync(path.join(outDir,'tray.ico'),ico(TRAY_SIZES))
    for(const size of [16,32,96,144])out('icon-'+size+'x'+size+'.png',images.get(size))
    for(const size of [192,512]){
      out('icon-'+size+'.png',images.get(size))
      out('icon-maskable-'+size+'.png',await render(size,true))
    }
    out('apple-touch-icon.png',await render(180,true))
    out('icon.ico',ico([16,20,24,32,40,48,64,96,128,256]))
    out('favicon.ico',ico([16,32,48]))
    // ICNS 的高清条目直接封装各尺寸 PNG。
    const chunk=(key,data)=>{
      const header=Buffer.alloc(8)
      header.write(key)
      header.writeUInt32BE(data.length+8,4)
      return Buffer.concat([header,data])
    }
    const mac={icp4:16,icp5:32,icp6:64,ic07:128,ic08:256,ic09:512,ic10:1024,ic11:32,ic12:64,ic13:256,ic14:512}
    out('icon.icns',chunk('icns',Buffer.concat(Object.entries(mac).map(([key,size])=>chunk(key,images.get(size))))))
    console.log('Generated tomato app, web and tray assets')
  }finally{await browser.close()}
}
