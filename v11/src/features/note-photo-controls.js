// Photo sizes and horizontal positions are bounded, responsive percentages.
export function geometry(w,x){
 const number=(v,fallback)=>v==null||v===''||!Number.isFinite(Number(v))?fallback:Number(v);
 return {width:Math.round(Math.max(20,Math.min(100,number(w,100)))),x:Math.round(Math.max(0,Math.min(100,number(x,50))))};
}
export function applyPhotoGeometry(img,w=img.getAttribute('data-photo-width'),x=img.getAttribute('data-photo-x')){
 const g=geometry(w,x);img.dataset.photoWidth=String(g.width);img.dataset.photoX=String(g.x);
 img.style.width=g.width+'%';img.style.marginLeft=(100-g.width)*g.x/100+'%';img.style.marginRight='0';
 img.contentEditable='false';img.draggable=false;return g;
}
// Free geometry uses percentages of the note width for both axes.
const bounded=(v,min,max,fallback)=>v==null||v===''||!Number.isFinite(Number(v))?fallback:Math.max(min,Math.min(max,Number(v)));
const round=v=>Math.round(v*100)/100;
export function freeGeometry(w,h,x,y){
 const width=bounded(w,12,100,85),height=bounded(h,8,300,60);
 return {width:round(width),height:round(height),x:round(bounded(x,0,100-width,0)),y:round(bounded(y,0,20000,0))};
}
export function applyFreePhoto(img,w,h,x,y){
 const g=freeGeometry(w,h,x,y);
 for(const [key,value] of Object.entries(g))img.setAttribute('data-photo-'+key,String(value));
 img.setAttribute('data-photo-free','true');img.contentEditable='false';img.draggable=false;
 // Container query units are based on the writing surface's inline width.
 img.style.width=g.width+'%';img.style.height=g.height+'cqw';
 img.style.left=g.x+'%';img.style.top=g.y+'cqw';img.style.margin='0';
 img.classList.add('note-photo-free');return g;
}
export function resizeFree(g,dx,dy,width){
 const unit=100/Math.max(1,width);
 return freeGeometry(Math.min(100-g.x,g.width+dx*unit),g.height+dy*unit,g.x,g.y);
}
export function moveFree(g,dx,dy,width){
 const unit=100/Math.max(1,width);return freeGeometry(g.width,g.height,g.x+dx*unit,g.y+dy*unit);
}
export function installPhotoControls(body,onChange,removePhoto,isBusy){
 const surface=body.parentElement;
 const refreshExtent=()=>{let bottom=0;const w=body.clientWidth;if(w){for(const img of body.querySelectorAll('img[data-photo-free="true"]')){const g=freeGeometry(img.dataset.photoWidth,img.dataset.photoHeight,img.dataset.photoX,img.dataset.photoY);bottom=Math.max(bottom,(g.y+g.height)*w/100);} }const value=Math.ceil(bottom?bottom+16:0)+'px';if(body.style.getPropertyValue('--photo-extent')!==value)body.style.setProperty('--photo-extent',value);};
 let selected=null,gesture=null,frame=0;const points=new Map();
 const controls=document.createElement('div');controls.className='note-photo-overlay';controls.hidden=true;
 const trash=document.createElement('button');trash.type='button';trash.className='note-photo-trash';trash.setAttribute('aria-label','Supprimer la photo');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS(svg.namespaceURI,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');path.setAttribute('d','M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7');svg.append(path);trash.append(svg);
 const handle=document.createElement('button');handle.type='button';handle.className='note-photo-handle';handle.setAttribute('aria-label','Redimensionner la photo');handle.title='Glisse pour redimensionner';
 controls.append(trash,handle);surface.append(controls);
 trash.addEventListener('pointerdown',e=>e.preventDefault());trash.onclick=()=>{if(selected&&!isBusy()){const img=selected;clear();removePhoto(img);}};
 function position(){
  if(!selected||!body.contains(selected)){clear();return;}
  const r=selected.getBoundingClientRect(),s=surface.getBoundingClientRect();
  controls.style.left=(r.left-s.left)+'px';controls.style.top=(r.top-s.top)+'px';controls.style.width=r.width+'px';controls.style.height=r.height+'px';
 }
 function clear(){
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(selected){selected.classList.remove('note-photo-selected');selected.style.removeProperty('transform');}
  points.clear();gesture=null;selected=null;controls.hidden=true;
 }
 function select(img){if(isBusy()||!body.contains(img))return;clear();selected=img;if(img.dataset.photoFree!=='true')applyPhotoGeometry(img);img.classList.add('note-photo-selected');controls.hidden=false;document.activeElement?.blur();getSelection()?.removeAllRanges();position();}
 function distance(){const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
 function getFree(img){
  if(img.dataset.photoFree==='true')return freeGeometry(img.dataset.photoWidth,img.dataset.photoHeight,img.dataset.photoX,img.dataset.photoY);
  const r=img.getBoundingClientRect(),b=body.getBoundingClientRect(),unit=100/Math.max(1,body.clientWidth);
  const g=freeGeometry(r.width*unit,r.height*unit,(r.left-b.left)*unit,(r.top-b.top)*unit);
  // Preserve the original line height only until the first actual edit.
  body.append(img);applyFreePhoto(img,g.width,g.height,g.x,g.y);refreshExtent();return g;
 }
 function start(e){
  if(!selected||isBusy()||e.button!==0||(e.target!==selected&&e.target!==handle))return;
  e.preventDefault();e.stopPropagation();
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  try{e.target.setPointerCapture(e.pointerId);}catch{}
  if(points.size===1)gesture={kind:e.target===handle?'resize':'drag',startX:e.clientX,startY:e.clientY,dx:0,dy:0,bodyTop:body.getBoundingClientRect().top,bodyLeft:body.getBoundingClientRect().left,initial:null};
  else if(points.size===2&&gesture?.kind!=='resize'){
   const g=getFree(selected);gesture={kind:'pinch',distance:Math.max(1,distance()),initial:g};
  }
 }
 function draw(){
  frame=0;if(!selected||!gesture)return;
  const g=gesture;
  if(g.kind==='finished')return;
  if(!g.initial){
   if(Math.hypot(g.dx,g.dy)<2)return;
   g.initial=getFree(selected);
   // Moving the image out of text flow can change the scroll offset.
   g.bodyTop=body.getBoundingClientRect().top;g.bodyLeft=body.getBoundingClientRect().left;
  }
  const width=Math.max(1,body.clientWidth);let next=g.initial;
  if(g.kind==='pinch'&&points.size>=2){const scale=distance()/g.distance;const factor=Math.max(Math.max(12/g.initial.width,8/g.initial.height),Math.min(scale,(100-g.initial.x)/g.initial.width,300/g.initial.height));next=freeGeometry(g.initial.width*factor,g.initial.height*factor,g.initial.x,g.initial.y);}
  else if(g.kind==='resize')next=resizeFree(g.initial,g.dx,g.dy,width);
  else if(g.kind==='drag'){const rect=body.getBoundingClientRect();next=moveFree(g.initial,g.dx+g.bodyLeft-rect.left,g.dy+g.bodyTop-rect.top,width);}
  applyFreePhoto(selected,next.width,next.height,next.x,next.y);refreshExtent();position();
 }
 function move(e){
  if(!points.has(e.pointerId)||!gesture)return;e.preventDefault();points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(gesture.kind==='drag'||gesture.kind==='resize'){gesture.dx=e.clientX-gesture.startX;gesture.dy=e.clientY-gesture.startY;}
  if(!frame)frame=requestAnimationFrame(draw);
 }
 function end(e){
  if(!points.has(e.pointerId)||!gesture)return;e.preventDefault();
  const g=gesture;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(g.kind==='drag'||g.kind==='resize'){g.dx=e.clientX-g.startX;g.dy=e.clientY-g.startY;}
  if(frame)cancelAnimationFrame(frame);frame=0;
  if(e.type!=='pointercancel')draw();
  points.delete(e.pointerId);
  if(g.initial)onChange();
  if(g.kind==='pinch'&&points.size)gesture={kind:'finished'};else gesture=null;
  if(!points.size)gesture=null;position();
 }
 surface.addEventListener('pointerdown',start);surface.addEventListener('pointermove',move);surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',end);
 // Only selected images intercept gestures. Text and unselected images scroll normally.
 body.addEventListener('pointerdown',e=>{if(e.target.tagName==='IMG'&&!isBusy())e.preventDefault();});
 body.addEventListener('click',e=>{if(e.target.tagName==='IMG'){e.preventDefault();if(selected!==e.target)select(e.target);}});
 body.addEventListener('focusin',clear);body.addEventListener('input',()=>{clear();refreshExtent();});
 surface.addEventListener('pointerdown',e=>{if(selected&&e.target!==selected&&!controls.contains(e.target))clear();});
 body.closest('form').addEventListener('pointerdown',e=>{if(selected&&!surface.contains(e.target))clear();});
 handle.addEventListener('keydown',e=>{if(!selected||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const g=getFree(selected),w=body.clientWidth;const next=resizeFree(g,e.key==='ArrowRight'?10:e.key==='ArrowLeft'?-10:0,e.key==='ArrowDown'?10:e.key==='ArrowUp'?-10:0,w);applyFreePhoto(selected,next.width,next.height,next.x,next.y);refreshExtent();onChange();position();});
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{refreshExtent();if(selected)position();});observer.observe(surface);}
 return {clear,select,position,refreshExtent};
}
