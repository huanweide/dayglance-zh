import { tomatoSvg } from './tomato.js';
// 内容完全固定，任务名等动态值由隔离的预加载脚本写入 textContent。
export const markup = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>番茄钟 · 日历计划</title>
<style>
*{box-sizing:border-box}
html,body{width:100%;height:100%;margin:0;padding:0;overflow:hidden;background:transparent}
body{user-select:none;--ink:#512c28;--accent:#c43d30;--on:white;--bar:#ee7057;--paper:#fffaf4;--wash:#f8e9df;--muted:#78554d;--tint:#ffe2cd;--edge:#65381122;--hint:#23674d;font:12px 'Segoe UI Variable Text','Microsoft YaHei UI',sans-serif;color:var(--ink)}
body.mint{--accent:#21694f;--bar:#3c9977;--paper:#f5fbf4;--wash:#e1eee4;--tint:#dbf4e6}
main{position:relative;height:100%;width:100%;border-radius:20px;overflow:hidden;padding:8px 14px 12px;background:radial-gradient(ellipse at 5% 28%,var(--tint),transparent 57%),var(--paper);box-shadow:inset 0 0 0 1px var(--edge);-webkit-app-region:drag}
header,section,footer{display:flex;align-items:center;gap:8px}
header{height:26px;gap:4px;margin-right:-5px}
header strong{display:inline-flex;align-items:center;gap:6px;font-size:12px;letter-spacing:.04em;color:var(--accent)}
header strong:before{content:'';width:7px;height:7px;border-radius:100%;background:var(--bar)}
.paused header strong:before{background:linear-gradient(to right,currentColor 33%,transparent 33% 66%,currentColor 66%);height:9px;border-radius:1px}
#bank{font-size:11px;color:var(--muted);margin:0 auto 0 6px;font-variant-numeric:tabular-nums}
button{font:inherit;color:inherit;border:0;cursor:pointer;border-radius:17px;background:transparent;-webkit-app-region:no-drag;display:flex;align-items:center;justify-content:center;gap:6px}
button[hidden]{display:none}
button:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
button:hover{filter:brightness(.94);background:var(--wash)}
button:active{transform:translateY(1px)}
header button{width:26px;height:26px;padding:0;color:var(--muted)}
section{height:68px;gap:14px;position:relative}
section>div{min-width:0;flex:1}
#time{font:650 38px/1.05 'Segoe UI Variable Display','Segoe UI',sans-serif;letter-spacing:-.035em;font-variant-numeric:tabular-nums}
#task{font-size:12px;line-height:19px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;color:var(--muted)}
aside{height:4px;margin:4px 0 8px;background:var(--wash);border-radius:8px;overflow:hidden}
#progress{height:100%;background:var(--bar);border-radius:8px;transition:width .3s}
footer button{height:34px;flex:1;background:var(--wash);font-size:13px;font-weight:600}
footer button{border-radius:20px}
#primary{color:var(--on);background:var(--accent);flex:1.45}
#primary:is([data-action=resume],[data-action=start],[data-action=continue]):before{content:'';width:10px;height:11px;background:currentColor;clip-path:polygon(6% 0,100% 50%,6% 100%);border-radius:2px}
#primary[data-action=pause]:before{content:'';width:8px;height:10px;border:solid currentColor;border-width:0 3px;box-sizing:border-box}
.sleep,.joy,.paused .eyes,.mint .eyes,.celebrate .eyes,.celebrate.mint .sleep{display:none}
.celebrate .joy{display:block}
section>svg{flex:none;filter:drop-shadow(0 4px 3px #76332624)}
.paused .sleep,.mint .sleep{display:block}
.long #time{font-size:29px}
.flow #progress{width:100%!important;background:repeating-linear-gradient(110deg,#399779 0 5px,transparent 5px 10px)}
section::before,section::after{content:'✦';position:absolute;opacity:0;left:2px;top:12px;font-size:15px;color:#e89830;pointer-events:none}
section::after{left:54px;top:8px;color:#ef7962}
.celebrate section svg{transform-origin:50% 88%;animation:studyHop .72s ease-out 2}
.celebrate section::before,.celebrate section::after{animation:studyTwinkle 1.2s both}
.celebrate section::after{animation-delay:.13s}
@keyframes studyHop{0%,100%{transform:none}20%{transform:scale(1.08,.87)}50%{transform:translateY(-7px) rotate(-8deg)}75%{transform:scale(1.04,.96) rotate(5deg)}}
@keyframes studyTwinkle{0%{opacity:0;transform:scale(.25)}35%{opacity:1}100%{opacity:0;transform:translateY(-13px) rotate(90deg)}}
@media(prefers-reduced-motion:reduce){body *:not(#time),section::before,section::after{animation:none!important;transition:none!important}}
@media(prefers-color-scheme:dark){
  body,body.mint{--paper:#2a2023;--ink:#fff4e5;--muted:#e0c5b9;--wash:#483336;--tint:#452724;--accent:#ff9f85;--on:#39201b;--bar:#ff8d70;--edge:#e5fff329;--hint:#aae1c6}
  body.mint{--accent:#95deb9;--on:#143c2a;--bar:#79d5ad;--tint:#234438}
}
</style></head><body><main>
<header><strong id="phase">专注中</strong><span id="bank"></span>
<button data-action="show" title="回到日历" aria-label="回到日历"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l8-8M5 4h7v7"/></svg></button><button data-action="unpin" title="隐藏悬浮钟" aria-label="隐藏悬浮钟"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8m0-8l-8 8"/></svg></button></header>
<section>${tomatoSvg(64,'live')}<div><div id="time" role="timer">25:00</div><div id="task">专注学习</div></div></section>
<aside><div id="progress"></div></aside><footer><button id="primary"></button><button id="secondary"></button></footer>
</main></body></html>`;
