
// A scroll or a cancelled pointer must never be interpreted as a long press.
export function bindThreadPress(row,open,activate){
 let timer=0,start=null,blockedUntil=0;
 const stop=()=>{clearTimeout(timer);timer=0;start=null;};
 const show=()=>{stop();blockedUntil=Date.now()+900;open(row);};
 row.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary){stop();return;}stop();start={id:e.pointerId,x:e.clientX,y:e.clientY};timer=setTimeout(show,520);});
 row.addEventListener('pointermove',e=>{if(start&&start.id===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)stop();});
 for(const type of ['pointerup','pointercancel','pointerleave','lostpointercapture'])row.addEventListener(type,stop);
 row.addEventListener('contextmenu',e=>{e.preventDefault();if(Date.now()>=blockedUntil)show();});
 row.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();show();}});
 row.addEventListener('click',e=>{if(Date.now()<blockedUntil){e.preventDefault();e.stopPropagation();return;}activate();});
 return stop;
}
