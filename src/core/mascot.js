// Idle animation: eyes lead, head follows, then both return to the viewer.
const SIZE=224,NECK=148;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const events=[[2800,1050,-1,0],[7400,1450,1,0],[13000,1150,0,1],[19600,1250,-.75,.25],[24700,1000,1,0],[31500,1550,0,1],[38700,1250,-1,0]];
const blinks=[1850,5020,9820,10130,16100,22100,28400,36100,42800];
function envelope(t,d,lead=0){t-=lead;if(t<0||t>d+350)return 0;return smooth(t/220)*(1-smooth((t-d)/350));}
export function mascotPose(elapsed){
 const t=((elapsed%46000)+46000)%46000;
 let gazeX=0,gazeY=0,headX=0,headY=0;
 for(const [start,d,x,y] of events){const a=envelope(t-start,d),b=envelope(t-start,d,105);gazeX+=x*a;gazeY+=y*a;headX+=x*b;headY+=y*b;}
 const frame=blinks.some(b=>t>=b&&t<b+135)?1:0;
 return {frame,gazeX,gazeY,headX,headY};
}
// Warp softly around the face. The atlas contains two fixed expressions, not a 3D rig.
export function paintMascot(ctx,image,pose){
 const {frame,gazeX=0,gazeY=0,headX=0,headY=0}=pose,sy=frame*SIZE;
 ctx.clearRect(0,0,SIZE,SIZE);
 ctx.drawImage(image,0,sy,SIZE,SIZE,0,0,SIZE,SIZE);
 if(!headX&&!headY&&!gazeX&&!gazeY)return;
 // Small coherent face displacement, tapered to the neck and to the edges.
 for(let y=0;y<NECK;y+=4){
  const h=Math.min(4,NECK-y),w=Math.sin(Math.PI*(y+h/2)/NECK);
  const dx=headX*4.5*w,dy=headY*2*w;
  ctx.drawImage(image,0,sy+y,SIZE,h,dx,y+dy,SIZE,h+1);
 }
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const visible=new Set();
const picture=new Image();
const epoch=performance.now();
let loaded=false,raf=0,last=0;
function paint(el,pose){if(!loaded||!el.context)return;paintMascot(el.context,picture,pose);el.classList.add('mascot-ready');}
function sync(){
 if(raf&&(!visible.size||document.hidden||reduced.matches)){cancelAnimationFrame(raf);raf=0;}
 if(reduced.matches&&loaded){for(const el of visible)paint(el,{frame:0});}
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
  if(loaded)paint(this,{frame:0});
  if(observer)observer.observe(this);else visible.add(this);
  sync();
 }
 disconnectedCallback(){observer?.unobserve(this);visible.delete(this);sync();}
}
if(!customElements.get('agent-mascot'))customElements.define('agent-mascot',AgentMascot);
picture.onload=()=>{if(picture.naturalWidth!==SIZE||picture.naturalHeight!==SIZE*2)return;loaded=true;for(const el of document.querySelectorAll('agent-mascot'))paint(el,{frame:0});sync();};
picture.src=new URL('../../assets/mascot-atlas.webp',import.meta.url).href;
document.addEventListener('visibilitychange',sync);
if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener?.(sync);
