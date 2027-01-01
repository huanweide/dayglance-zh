// 番茄小伙伴。只用固定矢量图元，应用、悬浮钟和托盘共用同一轮廓。
type Mood = 'awake' | 'rest' | 'joy' | 'live'
export function tomatoSvg(size=128,mood:Mood='awake',mask=false) {
  const tiny=size<48
  const inset=mask?15:0
  const ink='#50251f'
  const face = {
    eyes:`<g class="eyes">
      <g fill="${ink}"><ellipse cx="42" cy="72" rx="${tiny?7:5.7}" ry="8.3"/><ellipse cx="86" cy="72" rx="${tiny?7:5.7}" ry="8.3"/></g>
      ${tiny?'':'<g fill="#fff9ed"><circle cx="43.5" cy="69" r="2"/><circle cx="87.5" cy="69" r="2"/></g>'}
      <path d="M56 79Q64 90 72 79" stroke="${ink}" stroke-width="${tiny?6:3.7}" fill="none" stroke-linecap="round"/>
    </g>`,
    sleep:`<g class="sleep" stroke="${ink}" stroke-width="4" stroke-linecap="round" fill="none">
      <path d="M34 73q8 9 16 0m28 0q8 9 16 0M59 82q5 4 10 0"/>
    </g>`,
    joy:`<g class="joy">
      <path d="M34 73q7-13 16 0m28 0q8-13 16 0" fill="none" stroke="${ink}" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M53 77Q64 80 75 77Q74 93 64 93Q54 93 53 77" fill="${ink}"/>
      <path d="M57 87Q64 81 71 87Q64 95 57 87" fill="#ff978a"/>
    </g>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" data-tomato="${mood}" aria-hidden="true">
${mask?'<rect width="100%" height="100%" fill="#fff1d9"/>':''}
  <g transform="scale(${size/128}) translate(${inset} ${inset}) scale(${1-inset/64})" stroke-linejoin="round">
    <defs>
      <radialGradient id="fruit" cx=".37" cy=".24" r=".83">
        <stop stop-color="#ff9373"/><stop offset=".48" stop-color="#ff6551"/><stop offset=".84" stop-color="#f04438"/><stop offset="1" stop-color="#d9322f"/>
      </radialGradient>
      <linearGradient id="leaf" x2=".26" y2="1"><stop stop-color="#97dc79"/><stop offset="1" stop-color="#319256"/></linearGradient>
    </defs>
    <path d="M64 29C35 16 7 36 6 72C4 107 34 125 64 118C95 125 124 106 122 71C120 39 95 17 64 29Z" fill="url(#fruit)" stroke="#992e29" stroke-width="${tiny?5:3}"/>
    ${tiny?'':`<path d="M13 88C30 114 45 105 64 109C85 107 102 111 116 87C109 111 85 121 64 116C40 121 19 111 13 88Z" fill="#b72428" opacity=".35"/>
    <path d="M19 60q2-10 11-15" fill="none" stroke="#fff7de" stroke-width="7" stroke-linecap="round"/>
    <circle cx="18" cy="69" r="2.9" fill="#ffedd3"/>
    <path d="M31 39Q49 41 56 35L64 47L72 36Q85 42 99 39" stroke="#bd342a" stroke-width="5" fill="none" opacity=".36"/>`}
    <path d="M59 27Q57 15 63 7Q66 2 72 6Q74 9 70 14L68 25" stroke="#206140" stroke-width="3" fill="#428d4a"/>
    <path d="M63 29Q45 8 29 16Q33 23 44 28Q27 27 21 39Q39 45 53 36Q53 45 64 51Q74 46 75 35Q90 45 107 38Q99 27 84 28Q96 24 99 14Q77 12 63 29Z" stroke="#216440" stroke-width="${tiny?4:3}" fill="url(#leaf)"/>
    ${tiny?'':'<path d="M36 18Q47 17 54 24M72 25Q80 17 91 17" stroke="#c0ee8e" stroke-width="3" fill="none" stroke-linecap="round"/>'}
    <g fill="#ffb3a0"><ellipse cx="29" cy="83" rx="9" ry="5.1"/><ellipse cx="99" cy="83" rx="9" ry="5.1"/></g>
    ${mood==='live'?face.eyes+face.sleep+face.joy:mood==='joy'?face.joy:mood==='rest'?face.sleep:face.eyes}
    ${tiny?'':`<g fill="#ff917c" stroke="#b7322c" stroke-width="2.6"><path d="M31 95C25 86 14 92 17 99Q20 108 36 104Q38 99 31 95Z"/><path d="M97 95C103 86 114 92 111 99Q108 108 92 104Q90 99 97 95Z"/></g>`}
  </g>
</svg>`
}
