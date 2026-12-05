// Original approved portrait: upper atlas tile = eyes open; lower = original smile.
const SIZE=224,NECK=148;
export function mascotPose(elapsed){
 const phase=((elapsed%15000)+15000)%15000;
 const closed=phase<650||(phase>=3380&&phase<3570)||(phase>=7950&&phase<8150)||(phase>=11950&&phase<12140);
 const sway=6.8*Math.sin(elapsed/1080)+1.6*Math.sin(elapsed/2170);
 return {frame:closed?1:0,sway};
}
export function paintMascot(ctx,image,frame,sway){
 const sy=frame*SIZE;
 ctx.clearRect(0,0,SIZE,SIZE);
 ctx.drawImage(image,0,sy,SIZE,SIZE,0,0,SIZE,SIZE);
 // A gentle deformation of the upper portrait, tapering to zero at the neck.
 // The lower body, avatar bounds and surrounding interface never move.
 if(!sway)return;
 for(let y=0;y<NECK;y+=8){
  const h=Math.min(8,NECK-y),weight=Math.max(0,1-(y+h/2)/NECK);
  const dx=sway*weight*weight;
  ctx.drawImage(image,0,sy+y,SIZE,h,dx,y,SIZE,h);
 }
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const visible=new Set();
const picture=new Image();
const epoch=performance.now();
let loaded=false,raf=0,last=0;
function paint(el,pose){if(!loaded||!el.context)return;paintMascot(el.context,picture,pose.frame,pose.sway);el.classList.add('mascot-ready');}
function sync(){
 if(raf&&(!visible.size||document.hidden||reduced.matches)){cancelAnimationFrame(raf);raf=0;}
 if(reduced.matches&&loaded){for(const el of visible)paint(el,{frame:1,sway:0});}
 if(!raf&&loaded&&visible.size&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(tick);
}
function tick(now){
 raf=0;if(document.hidden||reduced.matches||!visible.size)return;
 // Cap at 30 FPS; both portraits share one clock and one decoded image.
 if(now-last>=1000/30){last=now;const pose=mascotPose(now-epoch);for(const el of visible)if(el.isConnected)paint(el,pose);}
 sync();
}
const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{
 for(const entry of entries){if(entry.isIntersecting&&entry.target.isConnected)visible.add(entry.target);else visible.delete(entry.target);}
 sync();
}):null;
class AgentMascot extends HTMLElement{
 connectedCallback(){
  if(!this.surface){this.surface=document.createElement('canvas');this.surface.width=this.surface.height=SIZE;this.surface.setAttribute('aria-hidden','true');this.context=this.surface.getContext('2d');this.append(this.surface);}
  if(!this.context)return;
  if(loaded)paint(this,{frame:1,sway:0});
  if(observer)observer.observe(this);else visible.add(this);
  sync();
 }
 disconnectedCallback(){observer?.unobserve(this);visible.delete(this);sync();}
}
if(!customElements.get('agent-mascot'))customElements.define('agent-mascot',AgentMascot);
picture.onload=()=>{if(picture.naturalWidth!==SIZE||picture.naturalHeight!==SIZE*2)return;loaded=true;for(const el of document.querySelectorAll('agent-mascot'))paint(el,{frame:1,sway:0});sync();};
picture.src=new URL('../../assets/mascot-atlas.webp',import.meta.url).href;
document.addEventListener('visibilitychange',sync);
if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener?.(sync);
