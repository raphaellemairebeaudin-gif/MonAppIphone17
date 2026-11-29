import { h } from '../../core/ui.js?v=214';

export function createWidgetDrag({grid,app,layout,selected,saveLayout,canDrag}) {
  let cancelDrag=null;
  function beginDrag(e,id,slot){
    if(!canDrag()||cancelDrag||e.button!==0||e.target.closest('button'))return;
    const pointer=e.pointerId, startX=e.clientX,startY=e.clientY, initial=slot.getBoundingClientRect(), positions=layout(), p=positions[id];
    const gap=12, cell=(grid.clientWidth-3*gap)/4, rowStep=172;
    let moved=false, target=p, ghost=null, marker=null;
    slot.setPointerCapture(pointer);
    const locate=ev=>{
      const rect=grid.getBoundingClientRect();
      const x=ev.clientX-(startX-initial.left)-rect.left, y=ev.clientY-(startY-initial.top)-rect.top;
      return {width:p.width,col:Math.max(0,Math.min(4-p.width,Math.round(x/(cell+gap)))),row:Math.max(0,Math.min(100,Math.round(y/rowStep)))};
    };
    const move=ev=>{
      if(ev.pointerId!==pointer)return;
      if(!moved&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<7)return;
      if(!moved){
        moved=true;ghost=slot.querySelector('.home-widget-face').cloneNode(true);
        ghost.classList.add('home-drag-ghost');Object.assign(ghost.style,{width:initial.width+'px',height:initial.height+'px',left:initial.left+'px',top:initial.top+'px'});
        document.body.append(ghost);slot.classList.add('home-drag-source');
        marker=h('div',{class:'home-drop-marker','aria-hidden':'true'});grid.append(marker);
      }
      if(ev.clientY>innerHeight-100)app.scrollTop+=14;
      else if(ev.clientY<120)app.scrollTop-=14;
      target=locate(ev);
      ghost.style.transform='translate3d('+(ev.clientX-startX)+'px,'+(ev.clientY-startY)+'px,0)';
      marker.style.gridColumn=(target.col+1)+' / span '+target.width;
      marker.style.gridRow=String(target.row+1);
    };
    const cleanup=()=>{
      slot.removeEventListener('pointermove',move);slot.removeEventListener('pointerup',end);slot.removeEventListener('pointercancel',cancel);slot.removeEventListener('lostpointercapture',cancel);
      if(slot.hasPointerCapture(pointer))slot.releasePointerCapture(pointer);
      ghost?.remove();marker?.remove();slot.classList.remove('home-drag-source');cancelDrag=null;
    };
    const end=ev=>{if(ev.pointerId!==pointer)return;const next=moved?layout(selected(),{[id]:locate(ev)}):null;cleanup();if(next)saveLayout(selected(),next);};
    const cancel=()=>cleanup();
    cancelDrag=cancel;
    slot.addEventListener('pointermove',move);slot.addEventListener('pointerup',end);slot.addEventListener('pointercancel',cancel);slot.addEventListener('lostpointercapture',cancel);
  }
  return { beginDrag, cancel:()=>cancelDrag?.() };
}
