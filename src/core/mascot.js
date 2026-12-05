// Layered 2D portrait: independent gaze and eyelids, gentle head movement.
const SIZE=768,UNIT=384;
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function createMotion(random=Math.random){
 let glanceStart=2500+random()*2400,glance=null,blinkStart=1800+random()*2200,blinkDuration=160,doubleBlink=false;
 const directions=[[-1,0],[1,0],[0,1],[-.65,.45],[.7,.25]];
 function pose(t){
  if(glance&&t>glanceStart+glance.duration+520){glance=null;glanceStart=t+2600+random()*5300;}
  if(!glance&&t>=glanceStart){const [x,y]=directions[Math.floor(random()*directions.length)];glance={x,y,duration:850+random()*1300};}
  if(t>blinkStart+blinkDuration){
   if(doubleBlink){blinkStart+=blinkDuration+130;doubleBlink=false;}
   else{blinkStart=t+2300+random()*4200;blinkDuration=145+random()*65;doubleBlink=random()<.15;}
  }
  let gazeX=0,gazeY=0,headX=0,headY=0;
  if(glance){
   const elapsed=t-glanceStart,d=glance.duration;
   const eye=smooth(elapsed/160)*(1-smooth((elapsed-d)/210));
   const head=smooth((elapsed-120)/300)*(1-smooth((elapsed-d-80)/440));
   gazeX=glance.x*eye;gazeY=glance.y*eye;headX=glance.x*head;headY=glance.y*head;
  }
  const b=(t-blinkStart)/blinkDuration;
  const blink=b>=0&&b<=1?Math.sin(Math.PI*b):0;
  return {gazeX,gazeY,headX,headY,blink};
 }
 return pose;
}
const neutral={gazeX:0,gazeY:0,headX:0,headY:0,blink:0};
function eye(ctx,x,y,rx,ry,tilt,pose){
 ctx.save();ctx.translate(x,y);ctx.rotate(tilt);
 const open=1-pose.blink;
 if(open<.14){
  ctx.beginPath();ctx.moveTo(-rx*1.13,ry*.25);ctx.quadraticCurveTo(0,-ry*1.25,rx*1.13,ry*.12);
  ctx.strokeStyle='#392118';ctx.lineWidth=4.8;ctx.lineCap='round';ctx.stroke();ctx.restore();return;
 }
 ctx.scale(1,Math.max(.14,open));
 ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,2*Math.PI);ctx.clip();
 const base=ctx.createLinearGradient(0,-ry,0,ry);base.addColorStop(0,'#2b1a14');base.addColorStop(.64,'#593820');base.addColorStop(1,'#ae7541');
 ctx.fillStyle=base;ctx.fillRect(-rx,-ry,rx*2,ry*2);
 const dx=pose.gazeX*rx*.43,dy=pose.gazeY*ry*.30;
 const iris=ctx.createRadialGradient(dx,dy,1,dx,dy,rx*.94);
 iris.addColorStop(0,'#160e0a');iris.addColorStop(.65,'#26160f');iris.addColorStop(1,'#704823');
 ctx.beginPath();ctx.ellipse(dx,dy,rx*.84,ry*.82,0,0,2*Math.PI);ctx.fillStyle=iris;ctx.fill();
 ctx.fillStyle='#fff9ed';ctx.beginPath();ctx.ellipse(dx+rx*.23,dy-ry*.43,rx*.22,ry*.19,0,0,2*Math.PI);ctx.fill();
 ctx.fillStyle='#fff1d380';ctx.beginPath();ctx.arc(dx-rx*.3,dy+ry*.42,1.5,0,2*Math.PI);ctx.fill();
 ctx.restore();
}
export function paintMascot(ctx,image,pose){
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,SIZE,SIZE);
 ctx.save();ctx.scale(SIZE/UNIT,SIZE/UNIT);
 // Keep the portrait filled inside the fixed circular viewport.
 ctx.translate(192,192);ctx.scale(1.075,1.075);ctx.rotate(pose.headX*.035);ctx.translate(-192+pose.headX*3,-192+pose.headY*4);
 ctx.drawImage(image,0,0,UNIT,UNIT);
 eye(ctx,134,181,18,23,-.19,pose);eye(ctx,275,156,17,22,-.20,pose);
 ctx.restore();
}
const motion=createMotion();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const visible=new Set();
const picture=new Image();
const epoch=performance.now();
let loaded=false,raf=0,last=0;
function paint(el,pose){if(!loaded||!el.context)return;paintMascot(el.context,picture,pose);el.classList.add('mascot-ready');}
function sync(){
 if(raf&&(!visible.size||document.hidden||reduced.matches)){cancelAnimationFrame(raf);raf=0;}
 if(reduced.matches&&loaded){for(const el of visible)paint(el,neutral);}
 if(!raf&&loaded&&visible.size&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(tick);
}
function tick(now){
 raf=0;if(document.hidden||reduced.matches||!visible.size)return;
 // Cap at 30 FPS; both portraits share one clock and one decoded image.
 if(now-last>=1000/30){last=now;const pose=motion(now-epoch);for(const el of visible)if(el.isConnected)paint(el,pose);}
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
  if(loaded)paint(this,neutral);
  if(observer)observer.observe(this);else visible.add(this);
  sync();
 }
 disconnectedCallback(){observer?.unobserve(this);visible.delete(this);sync();}
}
if(!customElements.get('agent-mascot'))customElements.define('agent-mascot',AgentMascot);
picture.onload=()=>{if(picture.naturalWidth!==SIZE||picture.naturalHeight!==SIZE)return;loaded=true;for(const el of document.querySelectorAll('agent-mascot'))paint(el,neutral);sync();};
picture.src=new URL('../../assets/mascot-face-hd.webp',import.meta.url).href;
document.addEventListener('visibilitychange',sync);
if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener?.(sync);
