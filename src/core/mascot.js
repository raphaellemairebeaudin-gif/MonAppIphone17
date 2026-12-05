// Black-and-gold mascot: original approved artwork, local mesh animation.
const SIZE=384;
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
const states=new Set(['neutral','thinking','happy','confused','error']);
let state='neutral',changed=0,until=0,previous={happy:0,confused:0,thinking:0,error:0};
const moodKeys=['happy','confused','thinking','error'];
function moodAt(t){const f=smooth((t-changed)/240);return Object.fromEntries(moodKeys.map(k=>[k,previous[k]+((state===k?1:0)-previous[k])*f]));}
export function setMascotMood(next){if(!states.has(next))return;const now=performance.now();previous=moodAt(now);state=next;changed=now;until=next==='thinking'||next==='neutral'?0:now+(next==='confused'?5500:3800);for(const el of document.querySelectorAll('agent-mascot'))el.dataset.mood=next;sync();}
export function moodForIntent(intent,knowledge=null){
 if(!intent||intent.confidence==='uncertain'||['unknown','multi','uncertainAction','taskClarify','topicClarify','ambiguousConfirmation','noteAction','taskCreateHelp'].includes(intent.kind))return 'confused';
 if(intent.kind==='publicDefinition')return knowledge?.extract&&!knowledge.unavailable?'happy':'confused';
 if(intent.kind==='addTask'&&(!intent.payload||intent.payload.error)||intent.kind==='learning'&&!intent.valid)return 'confused';
 return intent.confidence==='recognized'?'happy':'neutral';
}
// Each image feature is deformed within a small fixed rectangle. Source artwork is
// sampled rather than redrawing flat cartoon eyes. Outside the patch the mesh
// is identity, so the horns, texture and gold ring never shift or flicker.
const features=[
 {x:140,y:224,rx:25,ry:31,kind:'eye',side:-1},
 {x:245,y:224,rx:25,ry:31,kind:'eye',side:1},
 {x:139,y:193,rx:32,ry:17,kind:'brow',side:-1},
 {x:245,y:193,rx:32,ry:17,kind:'brow',side:1},
 {x:193,y:248,rx:33,ry:19,kind:'mouth',side:0}
];
function makeRig(image){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;const c=canvas.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0,SIZE,SIZE);
 return features.map(f=>{const x=f.x-f.rx,y=f.y-f.ry,w=2*f.rx+1,h=2*f.ry+1;const original=c.getImageData(x,y,w,h);return {...f,x0:x,y0:y,w,h,original,out:c.createImageData(w,h)};});
}
let patches=[];
const clampPixel=(v,max)=>Math.max(0,Math.min(max,v));
function warp(ctx,f,pose,mood){
 const {w,h,rx,ry,original,out}=f,src=original.data,dst=out.data;
 const happy=mood.happy||0,confused=mood.confused||0,thinking=mood.thinking||0,error=mood.error||0;
 const blink=pose.blink||0;
 let sx=1,sy=1,dx=0,dy=0,bend=0;
 if(f.kind==='eye'){
  // Golden reflection and eyelid close together; minimal translation for gaze.
  sy=Math.max(.065,(1+.12*confused-.14*happy-.06*thinking)*(1-.94*blink));
  sx=1+.06*happy-.04*confused;dx=(pose.gazeX||0)*1.7+(thinking*1.8);dy=(pose.gazeY||0)*1.1-thinking*2;
 }else if(f.kind==='brow'){
  dy=(confused*(f.side===-1?-6:2.5))-(happy*2.2)-(thinking*(f.side===1?2:0))+error*2;
  bend=confused*f.side*2;
 }else{
  sx=1+.18*happy-.18*confused;sy=1+happy*.32;dy=-happy*1.5;
  bend=happy*4-confused*9-error*5;
 }
 if(Math.abs(sx-1)+Math.abs(sy-1)+Math.abs(dx)+Math.abs(dy)+Math.abs(bend)<.008)return;
 // Piecewise inverse transform with smoothly fixed boundary. No seams.
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const nx=(x-rx)/rx,ny=(y-ry)/ry;
  const edge=Math.max(0,1-Math.pow(Math.abs(nx),4))*Math.max(0,1-Math.pow(Math.abs(ny),4));
  let u=x,v=y;
  // Instead of dividing by near-zero eyelid height (which repeats border
  // pixels), remap the central eye band and surrounding skin separately.
  if(f.kind==='eye'){
   const center=ry+dy*edge,half=21,top=center-half*sy,bottom=center+half*sy;
   let mapped=y;
   if(y<top)mapped=(ry-half)*y/Math.max(1,top);
   else if(y>bottom)mapped=ry+half+(y-bottom)*(ry-half)/Math.max(1,h-1-bottom);
   else mapped=ry+(y-center)/Math.max(.065,sy);
   v=y+(mapped-y)*Math.max(0,1-Math.pow(Math.abs(nx),4));
   u=x+((x-rx)*(1/sx-1)-dx)*edge;
  }else{
   u=x+((x-rx)*(1/sx-1)-dx)*edge;
   v=y+((y-ry)*(1/sy-1)-dy+bend*(nx*nx-.18))*edge;
  }
  u=clampPixel(u,w-1);v=clampPixel(v,h-1);const ix=Math.floor(u),iy=Math.floor(v),fx=u-ix,fy=v-iy;const ix1=Math.min(ix+1,w-1),iy1=Math.min(iy+1,h-1);const i=(y*w+x)*4;
  for(let k=0;k<3;k++){const a=src[(iy*w+ix)*4+k],b=src[(iy*w+ix1)*4+k],c=src[(iy1*w+ix)*4+k],d=src[(iy1*w+ix1)*4+k];dst[i+k]=(a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;}
  dst[i+3]=255;
 }
 ctx.putImageData(out,f.x0,f.y0);
}
export function paintMascot(ctx,image,pose,mood={}){
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,SIZE,SIZE);ctx.drawImage(image,0,0,SIZE,SIZE);
 // The eye and brow patches overlap slightly. Draw brows first, then eyes;
 // neither patch is modified for the ordinary neutral expression.
 for(const f of patches.filter(x=>x.kind==='brow'))warp(ctx,f,pose,mood);
 for(const f of patches.filter(x=>x.kind!=='brow'))warp(ctx,f,pose,mood);
}
const motion=createMotion(),reduced=matchMedia('(prefers-reduced-motion: reduce)'),visible=new Set(),picture=new Image(),epoch=performance.now();
let loaded=false,raf=0,last=0;
function paint(el,pose,mood){if(!loaded||!el.context)return;paintMascot(el.context,picture,pose,mood);el.classList.add('mascot-ready');}
function expire(now){if(until&&now>=until){previous=moodAt(now);state='neutral';changed=now;until=0;for(const el of document.querySelectorAll('agent-mascot'))el.dataset.mood='neutral';}}
let reducedTimer=0;
function sync(){
 if(raf&&(!visible.size||document.hidden||reduced.matches)){cancelAnimationFrame(raf);raf=0;}
 clearTimeout(reducedTimer);
 if(reduced.matches&&loaded&&!document.hidden&&visible.size){const now=performance.now();expire(now);const m=Object.fromEntries(moodKeys.map(k=>[k,Number(state===k)]));for(const el of visible)paint(el,neutral,m);if(until)reducedTimer=setTimeout(sync,Math.max(1,until-now));}
 if(!raf&&loaded&&visible.size&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(tick);
}
function tick(now){
 raf=0;if(document.hidden||reduced.matches||!visible.size)return;
 expire(now);
 if(now-last>=1000/24){last=now;const pose=motion(now-epoch),m=moodAt(now);for(const el of visible)if(el.isConnected)paint(el,pose,m);}
 sync();
}
const observer='IntersectionObserver'in window?new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting&&e.target.isConnected)visible.add(e.target);else visible.delete(e.target);}sync();}):null;
class AgentMascot extends HTMLElement{
 connectedCallback(){if(!this.surface){this.surface=document.createElement('canvas');this.surface.width=this.surface.height=SIZE;this.surface.setAttribute('aria-hidden','true');this.context=this.surface.getContext('2d');this.append(this.surface);}if(!this.context)return;this.dataset.mood=state;if(loaded)paint(this,neutral,moodAt(performance.now()));if(observer)observer.observe(this);else visible.add(this);sync();}
 disconnectedCallback(){observer?.unobserve(this);visible.delete(this);sync();}
}
if(!customElements.get('agent-mascot'))customElements.define('agent-mascot',AgentMascot);
picture.onload=()=>{if(picture.naturalWidth!==SIZE||picture.naturalHeight!==SIZE)return;patches=makeRig(picture);loaded=true;for(const el of document.querySelectorAll('agent-mascot'))paint(el,neutral,moodAt(performance.now()));sync();};
picture.src=new URL('../../assets/mascot-gold-badge.webp',import.meta.url).href;
document.addEventListener('visibilitychange',sync);
if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener?.(sync);
