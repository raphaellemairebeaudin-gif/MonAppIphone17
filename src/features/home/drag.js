import { h } from '../../core/ui.js?v=245';

export function createWidgetDrag({grid,app,layout,selected,saveLayout,canDrag,onFinish}) {
 let cancelDrag=null;
 function beginDrag(e,id,slot){
  if(!canDrag()||cancelDrag||e.button!==0||e.target.closest('button'))return;
  const pointer=e.pointerId,startX=e.clientX,startY=e.clientY,initial=slot.getBoundingClientRect(),positions=layout(),p=positions[id],ids=selected();
  const css=getComputedStyle(grid),gap=parseFloat(css.columnGap)||12,rowGap=parseFloat(css.rowGap)||12;
  const step=(grid.clientWidth+gap)/4,rowStep=initial.height+rowGap;
  const maxRow=Math.min(100,Math.max(...Object.values(positions).map(v=>v.row))+1);
  let moved=false,ghost=null,marker=null,frame=0,lastX=startX,lastY=startY,lastTime=0,targetKey='',next=null;
  const peers=[...grid.querySelectorAll('[data-widget-id]')].filter(el=>el!==slot);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  slot.setPointerCapture(pointer);
  function locate(){
   const rect=grid.getBoundingClientRect();
   return {width:p.width,col:Math.max(0,Math.min(4-p.width,Math.round((lastX-startX+initial.left-rect.left)/step))),row:Math.max(0,Math.min(maxRow,Math.round((lastY-startY+initial.top-rect.top)/rowStep)))};
  }
  function paint(){
   const target=locate(),key=target.row+':'+target.col;
   ghost.style.transform='translate3d('+(lastX-startX)+'px,'+(lastY-startY)+'px,0)';
   if(key===targetKey)return;
   targetKey=key;
   next=layout(ids,{[id]:target});
   marker.style.gridColumn=(target.col+1)+' / span '+target.width;
   marker.style.gridRow=String(target.row+1);
   for(const el of peers){
    const k=el.dataset.widgetId,a=positions[k],b=next[k];
    if(!a||!b)continue;
    el.style.transform='translate3d('+((b.col-a.col)*step)+'px,'+((b.row-a.row)*rowStep)+'px,0)';
   }
  }
  function tick(time){
   const dt=lastTime?Math.min(32,time-lastTime):16;lastTime=time;
   const bounds=app.getBoundingClientRect(),top=Math.max(100,bounds.top+60),bottom=Math.min(innerHeight,bounds.bottom)-80;
   const speed=lastY>bottom?Math.min(18,(lastY-bottom)*.22):lastY<top?-Math.min(18,(top-lastY)*.22):0;
   if(speed)app.scrollTop+=speed*dt/16;
   paint();frame=requestAnimationFrame(tick);
  }
  function move(ev){
   if(ev.pointerId!==pointer)return;
   lastX=ev.clientX;lastY=ev.clientY;
   if(!moved&&Math.hypot(lastX-startX,lastY-startY)<7)return;
   if(!moved){
    moved=true;ghost=slot.querySelector('.home-widget-face').cloneNode(true);
    ghost.classList.add('home-drag-ghost');Object.assign(ghost.style,{width:initial.width+'px',height:initial.height+'px',left:initial.left+'px',top:initial.top+'px'});
    document.body.append(ghost);slot.classList.add('home-drag-source');
    marker=h('div',{class:'home-drop-marker','aria-hidden':'true'});grid.append(marker);
    for(const el of peers)if(!reduced)el.classList.add('home-drag-peer');
    frame=requestAnimationFrame(tick);
   }
  }
  function cleanup(){
   cancelAnimationFrame(frame);
   slot.removeEventListener('pointermove',move);slot.removeEventListener('pointerup',end);slot.removeEventListener('pointercancel',cancel);slot.removeEventListener('lostpointercapture',cancel);
   if(slot.hasPointerCapture(pointer))slot.releasePointerCapture(pointer);
   ghost?.remove();marker?.remove();slot.classList.remove('home-drag-source');
   for(const el of peers){el.classList.remove('home-drag-peer');el.style.removeProperty('transform');}
   cancelDrag=null;
  }
  function end(ev){
   if(ev.pointerId!==pointer)return;
   lastX=ev.clientX;lastY=ev.clientY;
   if(moved)paint();
   const result=moved?next:null;
   cleanup();
   if(result&&ids.some(k=>result[k].row!==positions[k].row||result[k].col!==positions[k].col))saveLayout(ids,result);
   onFinish?.();
  }
  function cancel(){cleanup();onFinish?.();}
  cancelDrag=cancel;
  slot.addEventListener('pointermove',move);slot.addEventListener('pointerup',end);slot.addEventListener('pointercancel',cancel);slot.addEventListener('lostpointercapture',cancel);
 }
 return {beginDrag,cancel:()=>cancelDrag?.(),active:()=>!!cancelDrag};
}
