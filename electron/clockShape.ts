// 逐行求圆弧内的水平线段。中部整块保留，只有圆角部分需要额外的矩形。
export function clockShape(width: number, height: number, radius: number) {
  const r = Math.min(Math.round(radius), Math.floor(Math.min(width,height) / 2))
  const rows = [{x:0,y:r,width,height:height - 2*r}]
  for (let y=0;y<r;y++) {
    const x = Math.round(r - Math.sqrt(r*r - (r-y-0.5)**2))
    rows.push({x,y,width:width-2*x,height:1}, {x,y:height-y-1,width:width-2*x,height:1})
  }
  return rows
}
