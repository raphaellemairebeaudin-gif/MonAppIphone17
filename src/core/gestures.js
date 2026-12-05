// Only the sheet handle captures gestures; regular scrolling and buttons remain native.
export function shouldDismiss(distance,velocity,height){return distance>Math.min(140,height*.32)||(distance>28&&velocity>.65);}
export function installSheetGesture(handle,surface,dialog){let state=null;
 function reset(){surface.style.removeProperty('transform');surface.classList.remove('dragging');state=null;}
 handle.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;state={id:e.pointerId,y:e.clientY,t:performance.now(),lastY:e.clientY,lastT:performance.now(),velocity:0};handle.setPointerCapture(e.pointerId);surface.classList.add('dragging');});
 handle.addEventListener('pointermove',e=>{if(!state||e.pointerId!==state.id)return;const t=performance.now();state.velocity=(e.clientY-state.lastY)/Math.max(1,t-state.lastT);state.lastY=e.clientY;state.lastT=t;const d=Math.max(0,e.clientY-state.y);surface.style.transform='translateY('+d+'px)';});
 handle.addEventListener('pointerup',e=>{if(!state||e.pointerId!==state.id)return;const d=Math.max(0,e.clientY-state.y),v=performance.now()-state.lastT<100?state.velocity:0;const dismiss=shouldDismiss(d,v,surface.offsetHeight);reset();if(dismiss)dialog.close();});
 handle.addEventListener('pointercancel',reset);handle.addEventListener('lostpointercapture',reset);
}
