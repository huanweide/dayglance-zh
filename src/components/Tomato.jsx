import React from 'react'

// 只使用打包时随应用一起发布的表情，不请求远端图片。
export const tomatoAsset = mood => (import.meta.env.BASE_URL || './') + 'tomato-' + mood + '.svg'

export default function Tomato({mood='awake',size=36,className=''}) {
  return <img src={tomatoAsset(mood)} alt="" aria-hidden="true" draggable="false" width={size} height={size}
    className={'tomato-mark '+className} data-tomato={mood}/>
}
