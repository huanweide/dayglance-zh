// 与扇区共用角度。左右两列各自从中间向两端排，不交换相邻扇区的顺序。
export function ringLayout(width,slices,heights=[]) {
  const compact=width<520
  const radius=Math.min(166,width*(compact ? .216 : .205))
  const column=Math.floor(width*(compact ? .222 : .232))
  const end=width/2-column-2
  const labels=slices.map(({a,b},index)=>{
    const angle=slices.length===1?-Math.PI/5:(a+b)/2
    const dx=Math.cos(angle),dy=Math.sin(angle)
    const side=dx<0?-1:1
    const h=heights[index]|| (compact?42:51)
    const x=radius*.92*dx
    const y=radius*.92*.71*dy
    const elbow=side*Math.min(end-(compact?6:14),radius*(1.12*Math.abs(dx)+.07))
    // 对半分时两个角度正好水平，也保留清晰的折角。
    const tilt=(dy<0?-1:1)*Math.max(0,.105-Math.abs(dy)*.28)
    return {index,side,h,x,y,elbow,target:(dy*.94+tilt)*radius}
  })
  const gap=compact?4:7
  let top=radius*.82,bottom=radius*.98
  for(const side of [-1,1]){
    const col=labels.filter(p=>p.side===side).sort((a,b)=>a.y-b.y)
    if(!col.length)continue
    const mid=col.reduce((best,p,i)=>Math.abs(p.y)<Math.abs(col[best].y)?i:best,0)
    for(const dir of [-1,1]){
      for(let i=mid+dir;col[i];i+=dir){
        const prev=col[i-dir],p=col[i]
        const limit=prev.target+dir*((p.h+prev.h)/2+gap)
        p.target=dir===1?Math.max(p.target,limit):Math.min(p.target,limit)
      }
    }
    top=Math.max(top,-col[0].target+col[0].h/2)
    bottom=Math.max(bottom,col.at(-1).target+col.at(-1).h/2)
  }
  const cx=width/2,cy=Math.ceil(top+6)
  for(const p of labels) {
    p.points=[[cx+p.x,cy+p.y],[cx+p.elbow,cy+p.target],[cx+p.side*end,cy+p.target]]
    p.left=p.side<0?0:width-column
    p.top=cy+p.target-p.h/2
  }
  return {width,height:Math.ceil(cy+bottom+6),cx,cy,radius,column,labels,compact}
}
