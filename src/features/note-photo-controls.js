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
export function resizeFromCorner(initial,dx,dy,parentWidth,imageWidth,imageHeight){
 const w=Math.max(1,imageWidth),h=Math.max(1,imageHeight);
 return geometry(initial.width+100*(dx*w+dy*h)/(w*w+h*h)*w/Math.max(1,parentWidth),initial.x);
}
export function installPhotoControls(body,onChange,removePhoto,isBusy){
 const surface=body.parentElement;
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
 function select(img){if(isBusy()||!body.contains(img))return;clear();selected=img;applyPhotoGeometry(img);img.classList.add('note-photo-selected');controls.hidden=false;document.activeElement?.blur();getSelection()?.removeAllRanges();position();}
 function distance(){const [a,b]=[...points.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
 function start(e){
  if(!selected||isBusy()||e.button!==0||(e.target!==selected&&e.target!==handle))return;
  e.preventDefault();e.stopPropagation();
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  try{e.target.setPointerCapture(e.pointerId);}catch{}
  const r=selected.getBoundingClientRect();
  if(points.size===1)gesture={kind:e.target===handle?'resize':'drag',startX:e.clientX,startY:e.clientY,dx:0,dy:0,initial:geometry(selected.dataset.photoWidth,selected.dataset.photoX),w:r.width,h:r.height,parentWidth:selected.parentElement.clientWidth};
  else if(points.size===2&&gesture?.kind!=='resize'){selected.style.removeProperty('transform');gesture={kind:'pinch',distance:Math.max(1,distance()),initial:geometry(selected.dataset.photoWidth,selected.dataset.photoX)};}
 }
 function draw(){
  frame=0;if(!selected||!gesture)return;
  const g=gesture;
  if(g.kind==='pinch'&&points.size>=2)applyPhotoGeometry(selected,g.initial.width*distance()/g.distance,g.initial.x);
  else if(g.kind==='resize'){const next=resizeFromCorner(g.initial,g.dx,g.dy,g.parentWidth,g.w,g.h);applyPhotoGeometry(selected,next.width,next.x);}
  else if(g.kind==='drag')selected.style.transform='translate3d('+g.dx+'px,'+g.dy+'px,0)';
  position();
 }
 function move(e){
  if(!points.has(e.pointerId)||!gesture)return;e.preventDefault();points.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(gesture.kind==='drag'||gesture.kind==='resize'){gesture.dx=e.clientX-gesture.startX;gesture.dy=e.clientY-gesture.startY;}
  if(!frame)frame=requestAnimationFrame(draw);
 }
 function drop(img,x,y,dx,dy){
  const r=img.getBoundingClientRect(),b=body.getBoundingClientRect(),g=geometry(img.dataset.photoWidth,img.dataset.photoX);
  const desiredLeft=r.left-b.left;
  img.style.removeProperty('transform');
  if(Math.abs(dy)>12){
   img.style.pointerEvents='none';controls.hidden=true;let target=null;
   try{target=document.caretRangeFromPoint?.(Math.max(b.left+2,Math.min(b.right-2,x)),y)||null;}catch{}
   img.style.removeProperty('pointer-events');controls.hidden=false;
   if(target&&body.contains(target.startContainer)&&target.startContainer!==img&&!img.contains(target.startContainer)){
    const el=target.startContainer.nodeType===1?target.startContainer:target.startContainer.parentElement;
    const protectedBlock=el?.closest('table,a,ul,ol');
    if(protectedBlock&&body.contains(protectedBlock)){target.setStartAfter(protectedBlock);target.collapse(true);}
    try{target.collapse(true);target.insertNode(img);}catch{}
   }else{
    const candidates=[...body.children].filter(el=>el!==img&&!el.contains(img));
    const next=candidates.find(el=>{const rr=el.getBoundingClientRect();return y<rr.top+rr.height/2;});
    if(next)body.insertBefore(img,next);else if(y>=b.top)body.append(img);
   }
  }
  const p=img.parentElement.getBoundingClientRect(),space=Math.max(0,p.width*(100-g.width)/100);
  applyPhotoGeometry(img,g.width,space?100*(b.left+desiredLeft-p.left)/space:g.x);onChange();position();
 }
 function end(e){
  if(!points.has(e.pointerId)||!gesture)return;e.preventDefault();
  if(frame){cancelAnimationFrame(frame);draw();}
  const g=gesture,img=selected;points.delete(e.pointerId);
  if(e.type==='pointercancel'){img?.style.removeProperty('transform');points.clear();gesture=null;onChange();position();return;}
  if(g.kind==='pinch'){if(points.size<2){gesture={kind:'finished'};onChange();}}
  else if(g.kind==='resize'){onChange();gesture=null;}
  else if(g.kind==='drag'){
   if(Math.hypot(g.dx,g.dy)>5)drop(img,e.clientX,e.clientY,g.dx,g.dy);
   else{img.style.removeProperty('transform');position();}
   gesture=null;
  }
  if(!points.size)gesture=null;
 }
 surface.addEventListener('pointerdown',start);surface.addEventListener('pointermove',move);surface.addEventListener('pointerup',end);surface.addEventListener('pointercancel',end);
 // Only selected images intercept gestures. Text and unselected images scroll normally.
 body.addEventListener('pointerdown',e=>{if(e.target.tagName==='IMG'&&!isBusy())e.preventDefault();});
 body.addEventListener('click',e=>{if(e.target.tagName==='IMG'){e.preventDefault();if(selected!==e.target)select(e.target);}});
 body.addEventListener('focusin',clear);body.addEventListener('input',clear);
 surface.addEventListener('pointerdown',e=>{if(selected&&e.target!==selected&&!controls.contains(e.target))clear();});
 body.closest('form').addEventListener('pointerdown',e=>{if(selected&&!surface.contains(e.target))clear();});
 handle.addEventListener('keydown',e=>{if(!selected||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const g=geometry(selected.dataset.photoWidth,selected.dataset.photoX);applyPhotoGeometry(selected,g.width+(['ArrowRight','ArrowDown'].includes(e.key)?5:-5),g.x);onChange();position();});
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(selected)position();});observer.observe(surface);}
 return {clear,select,position};
}
