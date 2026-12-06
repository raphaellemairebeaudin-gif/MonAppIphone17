// Follow the visual viewport only for the active note editor. Keep other
// screens' existing keyboard behavior, and never resize the Agent here.
export function installViewport(app){
 const viewport=window.visualViewport;if(!viewport)return;let frame=0,noteBaseline=0,noteKeyboard=false;
 const clearNote=()=>{noteBaseline=0;noteKeyboard=false;app.style.removeProperty('--note-visible-height');app.style.removeProperty('--note-visible-top');};
 function update(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
  if(app.classList.contains('agent-layout')){clearNote();app.classList.remove('keyboard-open');app.style.removeProperty('--keyboard-inset');return;}
  const focused=document.activeElement;
  const editing=focused&&['INPUT','TEXTAREA','SELECT'].includes(focused.tagName)&&!['checkbox','radio','button'].includes(focused.type);
  const note=app.dataset.screen==='notes'&&!app.hidden&&app.querySelector('.page-host[data-view="notes"]:not([hidden]) .editing-note');
  if(note){
   const height=viewport.height,top=Math.max(0,viewport.offsetTop||0);
   if(!noteBaseline)noteBaseline=Math.max(window.innerHeight,height);
   const shrink=Math.max(noteBaseline,window.innerHeight)-height;
   // Keep the keyboard layout through focus transfer and viewport panning.
   noteKeyboard=shrink>90||(noteKeyboard&&shrink>40);
   if(!noteKeyboard)noteBaseline=Math.max(window.innerHeight,height);
   app.classList.toggle('keyboard-open',noteKeyboard);
   app.style.removeProperty('--keyboard-inset');
   if(noteKeyboard){app.style.setProperty('--note-visible-height',Math.round(height)+'px');app.style.setProperty('--note-visible-top',Math.round(top)+'px');}
   else{app.style.removeProperty('--note-visible-height');app.style.removeProperty('--note-visible-top');}
   return;
  }
  clearNote();
  const obscured=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop);
  const keyboard=editing&&obscured>90;
  app.classList.toggle('keyboard-open',keyboard);
  if(keyboard)app.style.setProperty('--keyboard-inset',Math.round(obscured)+'px');else app.style.removeProperty('--keyboard-inset');
 });}
 viewport.addEventListener('resize',update);viewport.addEventListener('scroll',update);
 window.addEventListener('resize',update);document.addEventListener('focusin',update);document.addEventListener('focusout',update);
 new MutationObserver(update).observe(app,{attributes:true,attributeFilter:['data-screen','hidden']});
 // Editor can be entered/exited without navigating to a different tab.
 const page=app.querySelector('#page');if(page)new MutationObserver(records=>{if(records.some(r=>r.target.classList?.contains('notes-screen')))update();}).observe(page,{subtree:true,attributes:true,attributeFilter:['class']});
 update();
}
