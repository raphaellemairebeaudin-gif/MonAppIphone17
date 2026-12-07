import {mountGoldMesh} from './logo-mesh.js?v=10.7';
let mood='neutral',timer=0;const allowed=new Set(['neutral','thinking','happy','confused','error','listening']);
export function setMascotMood(next){if(!allowed.has(next))return;mood=next;clearTimeout(timer);for(const el of document.querySelectorAll('agent-mascot'))el.dataset.mood=next;if(!['neutral','thinking','listening'].includes(next))timer=setTimeout(()=>setMascotMood('neutral'),2200);}
export function moodForIntent(intent,knowledge=null){if(!intent||intent.confidence==='uncertain'||['unknown','multi','uncertainAction','taskClarify','topicClarify','ambiguousConfirmation','noteAction','taskCreateHelp'].includes(intent.kind))return 'confused';if(intent.kind==='publicDefinition')return knowledge?.extract&&!knowledge.unavailable?'happy':'confused';if(intent.kind==='addTask'&&(!intent.payload||intent.payload.error)||intent.kind==='learning'&&!intent.valid)return 'confused';return intent.confidence==='recognized'?'happy':'neutral';}
// Extract both layers from the approved 512px original. No redraw or external service.
const originalURL=new URL('../../assets/app-icon-gold-edge-512.png',import.meta.url).href;
const SIZE=432,CX=259,CY=236,LEFT=CX-SIZE/2,TOP=CY-SIZE/2;
const starPath='M259 149 C263 211 273 226 328 236 C273 245 263 260 259 322 C254 260 243 246 189 236 C242 226 254 211 259 149 Z';
let artworkPromise=null;
function surface(){const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;return canvas;}
function extractArtwork(image){
 if(image.naturalWidth!==512||image.naturalHeight!==512)throw Error('Format inattendu');
 const base=surface(),ctx=base.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('Canvas indisponible');
 ctx.drawImage(image,LEFT,TOP,SIZE,SIZE,0,0,SIZE,SIZE);
 const pixels=ctx.getImageData(0,0,SIZE,SIZE),d=pixels.data;
 for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
  const i=(y*SIZE+x)*4,r=d[i],g=d[i+1],b=d[i+2],radius=Math.hypot(x-SIZE/2,y-SIZE/2);
  // Suppress the dark background and the square rim while retaining gold highlights.
  const edge=Math.max(0,Math.min(1,(212-radius)/9));
  const brightness=Math.max(0,Math.min(1,(r-43)/112));
  const warmth=Math.max(0,Math.min(1,(r-b-12)/53));
  const alpha=edge*brightness*Math.max(warmth,Math.max(0,Math.min(1,(r-155)/65)));
  d[i+3]=Math.round(d[i+3]*alpha);
 }
 ctx.putImageData(pixels,0,0);
 const star=surface(),sc=star.getContext('2d'),ring=surface(),rc=ring.getContext('2d');
 if(!sc||!rc)throw Error('Canvas indisponible');
 const outline=new Path2D(starPath);
 sc.save();sc.translate(-LEFT,-TOP);sc.clip(outline);sc.translate(LEFT,TOP);sc.drawImage(base,0,0);sc.restore();
 rc.drawImage(base,0,0);rc.save();rc.globalCompositeOperation='destination-out';rc.translate(-LEFT,-TOP);rc.fill(outline);rc.restore();
 return {star:star.toDataURL('image/png'),ring:ring.toDataURL('image/png'),full:base.toDataURL('image/png')};
}
function artwork(){if(!artworkPromise)artworkPromise=new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{try{resolve(extractArtwork(image));}catch(e){reject(e);}};image.onerror=reject;image.src=originalURL;});return artworkPromise;}
function layer(cls,src){const img=document.createElement('img');img.className=cls;img.src=src;img.alt='';img.draggable=false;img.decoding='async';return img;}
class AgentSymbol extends HTMLElement{
 connectedCallback(){
  this.dataset.mood=mood;
  if(this.firstElementChild||this.dataset.loading)return;
  this.dataset.loading='true';
  const stage=document.createElement('span');stage.className='identity-stage identity-fallback';
  const placeholder=layer('identity-static',new URL('../../assets/agent-symbol-v103.svg',import.meta.url).href);stage.append(placeholder);this.append(stage);
  artwork().then(a=>{
   if(!this.isConnected||!stage.isConnected)return;
   if(this.classList.contains('identity-nav'))stage.replaceChildren(layer('identity-static',a.full));
   else stage.replaceChildren(layer('identity-ring identity-ring-back',a.ring),layer('identity-star',a.star),layer('identity-ring identity-ring-front',a.ring));
   if(!this.classList.contains('identity-nav')&&!this.classList.contains('identity-flight')&&!matchMedia('(prefers-reduced-motion: reduce)').matches)this.tryMesh(stage);
  }).catch(()=>{}).finally(()=>delete this.dataset.loading);
 }
 tryMesh(stage){
  if(!this.isConnected||this.mesh||!this.getClientRects().length||!this.clientWidth||this.closest('[hidden]'))return;
  const canvas=document.createElement('canvas');canvas.className='identity-mesh';canvas.setAttribute('aria-hidden','true');this.append(canvas);
  const fallback=()=>{this.mesh?.dispose();this.mesh=null;canvas.remove();this.classList.remove('mesh-ready');};
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback();},{once:true});
  let model=null;try{model=mountGoldMesh(this,canvas);}catch{}
  if(!model){fallback();return;}this.mesh=model;this.classList.add('mesh-ready');
 }
 disconnectedCallback(){this.mesh?.dispose();this.mesh=null;this.classList.remove('mesh-ready');this.replaceChildren();delete this.dataset.loading;}
}
if(!customElements.get('agent-mascot'))customElements.define('agent-mascot',AgentSymbol);
document.addEventListener('visibilitychange',()=>document.documentElement.classList.toggle('motion-paused',document.hidden));
export function animateIn(el,dir=1){if(!el||matchMedia('(prefers-reduced-motion: reduce)').matches)return;el.animate?.([{opacity:0,transform:'translateX('+dir*13+'px) translateY(4px)'},{opacity:1,transform:'none'}],{duration:250,easing:'cubic-bezier(.2,.8,.2,1)'});}
export function orbitToHeader(from){if(!from||matchMedia('(prefers-reduced-motion: reduce)').matches)return;const dest=document.querySelector('#app .brand-mascot');if(!dest)return;const a=from.getBoundingClientRect(),b=dest.getBoundingClientRect();if(!a.width||!b.width)return;const ghost=document.createElement('agent-mascot');ghost.className='identity-flight';ghost.setAttribute('aria-hidden','true');Object.assign(ghost.style,{position:'fixed',left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px',zIndex:20,pointerEvents:'none',transformOrigin:'center'});document.body.append(ghost);const dx=b.left+b.width/2-a.left-a.width/2,dy=b.top+b.height/2-a.top-a.height/2,scale=b.width/a.width;dest.style.opacity='0';if(typeof ghost.animate!=='function'){ghost.remove();dest.style.removeProperty('opacity');return;}const motion=ghost.animate([{transform:'translate(0,0) scale(1)'},{transform:'translate(18px,5px) scale(1.05) rotate(9deg)',offset:.2},{transform:'translate('+ (dx-22)+'px,'+(dy*.78)+'px) scale(.58) rotate(-14deg)',offset:.72},{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'}],{duration:780,easing:'cubic-bezier(.22,.75,.2,1)',fill:'forwards'});motion.finished.catch(()=>{}).finally(()=>{ghost.remove();dest.style.removeProperty('opacity');});}
