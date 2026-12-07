import {rollingGlyphs} from '../src/rollingTitleGlyphs.js';
import {HEAD_SILHOUETTE_MASK} from '../src/approvedHeadSilhouetteMask.js';
const glyphs=rollingGlyphs[0];
const center=(Math.min(...glyphs.map(g=>g.x))+Math.max(...glyphs.map(g=>g.x+g.w)))/2/1440*100;
const title=outline=>glyphs.map(g=>'<span style="left:'+g.x/1440*100+'%;top:'+g.y/810*100+'%;width:'+g.w/1440*100+'%;height:'+225/810*100+'%"><svg xmlns="http://www.w3.org/2000/svg" viewBox="-7 -195 '+g.w+' 225" preserveAspectRatio="none"><path d="'+g.d+'" fill="'+(outline?'none':'#8a4cf3')+'" stroke="'+(outline?'#fff':'none')+'" stroke-width="2.4" stroke-linejoin="round"/></svg></span>').join('');
// Same source paths, coordinate system, mobile scaling and silhouette.
// This experimental shell is noninteractive, contains no fake controls,
// and is removed when the actual application has committed and painted.
const css=`
#jwv-critical-shell{display:none}
@media(max-width:700px){
html,body{margin:0;background:#fff}
#jwv-critical-shell{display:block;position:fixed;inset:0;z-index:1000;background:white;pointer-events:none;overflow:hidden;height:max(100svh,520px)}
#jwv-critical-shell .jwv-shell-head{position:absolute;left:50%;top:max(50svh,260px);width:min(150vw,calc(100svh * 16 / 9));aspect-ratio:16/9;transform:translate(-50%,-50%)}
#jwv-critical-shell .jwv-shell-head img{width:100%;height:100%;object-fit:fill;display:block}
#jwv-critical-shell .jwv-shell-title{position:absolute;left:50%;top:max(50svh,260px);width:min(calc(100vw - 36px),calc(100svh * 16 / 9));aspect-ratio:16/9;transform:translate(-50%,-50%)}
#jwv-critical-shell .jwv-shell-scene{position:absolute;inset:0;transform-origin:0 0;transform:translate(50%,50%) scale(.90) translate(-${center}%,-50%)}
#jwv-critical-shell .jwv-shell-scene span{position:absolute;display:block}
#jwv-critical-shell .jwv-shell-scene svg{width:100%;height:100%;display:block;overflow:visible}
#jwv-critical-shell .jwv-shell-ink{position:absolute;inset:0;mask-image:url("${HEAD_SILHOUETTE_MASK}");-webkit-mask-image:url("${HEAD_SILHOUETTE_MASK}");mask-repeat:no-repeat;-webkit-mask-repeat:no-repeat;mask-size:min(150vw,calc(100svh * 16 / 9)) auto;-webkit-mask-size:min(150vw,calc(100svh * 16 / 9)) auto;mask-position:center center;-webkit-mask-position:center center}
#jwv-critical-shell .jwv-shell-subtitle{position:absolute;inset:0;clip-path:inset(-45% 0 58.2716% 0)}
#jwv-critical-shell .jwv-shell-subtitle img{position:absolute;width:280vw;height:157.5vw;left:calc(50% - ${224.731/1440*280}vw);top:calc(35% - 20px - 58.33vw)}
}
`;
const visual='<div id="jwv-critical-shell" aria-hidden="true" inert><div class="jwv-shell-title"><div class="jwv-shell-scene">'+title(false)+'</div></div><div class="jwv-shell-head"><img id="jwv-shell-portrait" src="/new-homepage/head-placeholder.svg" alt="" fetchpriority="high" decoding="async"/></div><div class="jwv-shell-ink"><div class="jwv-shell-title"><div class="jwv-shell-scene">'+title(true)+'</div></div></div><div class="jwv-shell-title"><div class="jwv-shell-subtitle"><img src="/new-homepage/subtitle-portfolio.svg" alt="" decoding="async"/></div></div></div>';
export function criticalMobileShell(){
 return {name:'jwv-critical-mobile-shell',transformIndexHtml:{order:'pre',handler(html,ctx){
   if(!ctx.path.endsWith('/index.html')&&ctx.path!=='/')return html;
   if(!html.includes('<div id="root"></div>'))throw new Error('Critical shell insertion point missing');
   return html.replace('</head>','<style id="jwv-shell-css">'+css+'</style></head>').replace('<div id="root"></div>',visual+'<div id="root"></div>');
 }}};
}
