// Notes use the same document lock and visual viewport shell as Agent.
// Only the writing surface scrolls. Save is an ordinary flex footer inside that shell.
export function installViewport(app){
 const viewport=window.visualViewport;if(!viewport)return;
 let frame=0,held=false,baseline=0,hadKeyboard=false,lastHeight=-1,lastTop=-1;
 let restingHeight=0,checkTimers=[],verifyFrame=0,toolbarOffset=0;
 const activeNote=()=>!app.hidden&&app.dataset.screen==='notes'&&app.querySelector('.page-host[data-view="notes"]:not([hidden]) .editing-note');
 const focusedNote=()=>document.activeElement?.matches('.notes-screen.editing-note .note-title-input,.notes-screen.editing-note .note-body-input');
 function resetChecks(){for(const t of checkTimers)clearTimeout(t);checkTimers=[];if(verifyFrame)cancelAnimationFrame(verifyFrame);verifyFrame=0;toolbarOffset=0;app.style.removeProperty('--note-toolbar-shift');}
 function release(){
  if(!held)return;
  resetChecks();held=false;baseline=0;hadKeyboard=false;lastHeight=lastTop=-1;
  app.classList.remove('note-typing','keyboard-open','note-keyboard-visible');
  app.style.removeProperty('--note-visible-height');app.style.removeProperty('--note-visible-top');
  document.documentElement.classList.remove('note-keyboard-lock');document.body.classList.remove('note-keyboard-lock');
 }
 function begin(){
  if(held||!activeNote())return;
  held=true;baseline=Math.max(restingHeight,window.innerHeight,viewport.height);hadKeyboard=false;
  app.classList.add('note-typing','keyboard-open');
  document.documentElement.classList.add('note-keyboard-lock');document.body.classList.add('note-keyboard-lock');
 }
 // Compare the rendered toolbar against the actual visual viewport.
 // Correct only the footer if needed; never scroll or refocus the editor.
 function verifyToolbar(){
  verifyFrame=0;
  if(!activeNote()||!held||!app.classList.contains('note-keyboard-visible'))return;
  const toolbar=app.querySelector('.page-host[data-view="notes"]:not([hidden]) .editing-note .note-format-toolbar');
  if(!toolbar)return;
  const rect=toolbar.getBoundingClientRect();
  if(!rect.height)return;
  const bottom=viewport.offsetTop+viewport.height-8;
  const naturalBottom=rect.bottom-toolbarOffset;
  const shift=Math.min(0,Math.round(bottom-naturalBottom));
  if(Math.abs(shift-toolbarOffset)>1){toolbarOffset=shift;app.style.setProperty('--note-toolbar-shift',shift+'px');}
 }
 function verifySoon(){if(!verifyFrame)verifyFrame=requestAnimationFrame(verifyToolbar);}
 function checkOpening(){
  for(const t of checkTimers)clearTimeout(t);
  checkTimers=[80,180,350,600,900].map(ms=>setTimeout(()=>{if(activeNote()){schedule();verifySoon();}},ms));
 }
 function update(){
  if(activeNote()){
   const editing=focusedNote();
   if(editing&&!held)begin();
   if(!held){restingHeight=Math.max(window.innerHeight,viewport.height);return;}
   const height=Math.round(viewport.height),top=Math.max(0,Math.round(viewport.offsetTop||0));
   const shrunk=baseline-height>90||window.innerHeight-height>90;
   if(shrunk)hadKeyboard=true;
   // Software keyboard visibility is independent of editor focus.
   const keyboardVisible=shrunk||(app.classList.contains('note-keyboard-visible')&&baseline-height>=20);
   app.classList.toggle('note-keyboard-visible',keyboardVisible);
   if((hadKeyboard&&!shrunk&&baseline-height<20)||(!editing&&!keyboardVisible)){
    if(editing)document.activeElement.blur();
    release();return;
   }
   if(height!==lastHeight){app.style.setProperty('--note-visible-height',height+'px');lastHeight=height;}
   if(top!==lastTop){app.style.setProperty('--note-visible-top',top+'px');lastTop=top;}
   if(keyboardVisible)verifySoon();else if(toolbarOffset){toolbarOffset=0;app.style.removeProperty('--note-toolbar-shift');}
   // Never reset document scroll during native momentum. The fixed shell
   // already follows visualViewport; resetting scroll interrupts WebKit's fling.
   return;
  }
  release();restingHeight=Math.max(window.innerHeight,viewport.height);
  if(app.classList.contains('agent-layout')){app.classList.remove('keyboard-open');app.style.removeProperty('--keyboard-inset');return;}
  const focused=document.activeElement,editing=focused&&['INPUT','TEXTAREA','SELECT'].includes(focused.tagName)&&!['checkbox','radio','button'].includes(focused.type);
  const obscured=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop),keyboard=editing&&obscured>90;
  app.classList.toggle('keyboard-open',keyboard);
  if(keyboard)app.style.setProperty('--keyboard-inset',Math.round(obscured)+'px');else app.style.removeProperty('--keyboard-inset');
 }
 function schedule(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;update();});}
 app.addEventListener('focusin',()=>{if(activeNote()&&focusedNote()){begin();update();checkOpening();}else schedule();});
 app.addEventListener('pointerup',e=>{if(activeNote()&&e.target.closest?.('.note-title-input,.note-body-input')&&!e.target.closest?.('img'))checkOpening();},{passive:true});
 document.addEventListener('focusout',schedule);viewport.addEventListener('resize',schedule);viewport.addEventListener('scroll',schedule);
 window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});
 new MutationObserver(()=>{if(held&&!activeNote())release();schedule();}).observe(app,{attributes:true,attributeFilter:['data-screen','hidden']});
 const page=app.querySelector('#page');if(page)new MutationObserver(records=>{if(records.some(r=>r.target.classList?.contains('notes-screen')||r.target.matches?.('.page-host[data-view="notes"]'))){if(held&&!activeNote())release();schedule();}}).observe(page,{subtree:true,attributes:true,attributeFilter:['class','hidden']});
 if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>{if(activeNote()&&held)verifySoon();});observer.observe(app);}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&activeNote()){schedule();checkOpening();}});
 schedule();
}
