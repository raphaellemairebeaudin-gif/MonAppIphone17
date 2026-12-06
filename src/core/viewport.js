// Notes keep a single document-flow shell. Only settled viewport heights
// are applied; iOS scroll/offset events must not move the focused editor.
export function installViewport(app){
 const viewport=window.visualViewport;if(!viewport)return;
 let frame=0,noteBaseline=0,noteHeight=0,noteKeyboard=false,noteTimer=0;
 const activeNote=()=>app.dataset.screen==='notes'&&!app.hidden&&app.querySelector('.page-host[data-view="notes"]:not([hidden]) .editing-note');
 const clearNote=()=>{clearTimeout(noteTimer);noteTimer=0;noteBaseline=0;noteHeight=0;noteKeyboard=false;app.style.removeProperty('--note-visible-height');};
 function applyNote(){
  if(!activeNote())return;
  const height=Math.round(viewport.height),shrink=noteBaseline-height;
  const next=shrink>90||(noteKeyboard&&shrink>40);
  if(next){
   if(!noteKeyboard||Math.abs(height-noteHeight)>=4){noteHeight=height;app.style.setProperty('--note-visible-height',height+'px');}
  }else if(noteKeyboard){noteHeight=0;app.style.removeProperty('--note-visible-height');}
  if(next!==noteKeyboard){noteKeyboard=next;app.classList.toggle('keyboard-open',next);}
 }
 function update(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
  if(app.classList.contains('agent-layout')){clearNote();app.classList.remove('keyboard-open');app.style.removeProperty('--keyboard-inset');return;}
  const focused=document.activeElement;
  const editing=focused&&['INPUT','TEXTAREA','SELECT'].includes(focused.tagName)&&!['checkbox','radio','button'].includes(focused.type);
  if(activeNote()){
   if(!noteBaseline){noteBaseline=Math.max(window.innerHeight,Math.round(viewport.height));app.classList.remove('keyboard-open');app.style.removeProperty('--keyboard-inset');}
   clearTimeout(noteTimer);
   // A trailing measurement avoids chasing the keyboard animation or
   // repeated viewport shifts caused by focusing the textarea itself.
   noteTimer=setTimeout(applyNote,110);
   return;
  }
  clearNote();
  const obscured=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop);
  const keyboard=editing&&obscured>90;
  app.classList.toggle('keyboard-open',keyboard);
  if(keyboard)app.style.setProperty('--keyboard-inset',Math.round(obscured)+'px');else app.style.removeProperty('--keyboard-inset');
 });}
 viewport.addEventListener('resize',update);
 viewport.addEventListener('scroll',()=>{if(!activeNote())update();});
 window.addEventListener('resize',update);document.addEventListener('focusin',update);document.addEventListener('focusout',update);
 new MutationObserver(update).observe(app,{attributes:true,attributeFilter:['data-screen','hidden']});
 const page=app.querySelector('#page');if(page)new MutationObserver(records=>{if(records.some(r=>r.target.classList?.contains('notes-screen')))update();}).observe(page,{subtree:true,attributes:true,attributeFilter:['class']});
 update();
}
