// Notes use the same document lock and visual viewport shell as Agent.
// Only the writing surface scrolls. Save is an ordinary flex footer inside that shell.
export function installViewport(app){
 const viewport=window.visualViewport;if(!viewport)return;
 let frame=0,held=false,baseline=0,hadKeyboard=false,lastHeight=-1,lastTop=-1;
 const activeNote=()=>!app.hidden&&app.dataset.screen==='notes'&&app.querySelector('.page-host[data-view="notes"]:not([hidden]) .editing-note');
 const focusedNote=()=>document.activeElement?.matches('.notes-screen.editing-note .note-title-input,.notes-screen.editing-note .note-body-input');
 function release(){
  if(!held)return;
  held=false;baseline=0;hadKeyboard=false;lastHeight=lastTop=-1;
  app.classList.remove('note-typing','keyboard-open','note-keyboard-visible');
  app.style.removeProperty('--note-visible-height');app.style.removeProperty('--note-visible-top');
  document.documentElement.classList.remove('note-keyboard-lock');document.body.classList.remove('note-keyboard-lock');
 }
 function begin(){
  if(held||!activeNote())return;
  held=true;baseline=Math.max(window.innerHeight,viewport.height);hadKeyboard=false;
  app.classList.add('note-typing','keyboard-open');
  document.documentElement.classList.add('note-keyboard-lock');document.body.classList.add('note-keyboard-lock');
 }
 function update(){
  if(activeNote()){
   const editing=focusedNote();
   if(editing&&!held)begin();
   if(!held)return;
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
   // Never reset document scroll during native momentum. The fixed shell
   // already follows visualViewport; resetting scroll interrupts WebKit's fling.
   return;
  }
  release();
  if(app.classList.contains('agent-layout')){app.classList.remove('keyboard-open');app.style.removeProperty('--keyboard-inset');return;}
  const focused=document.activeElement,editing=focused&&['INPUT','TEXTAREA','SELECT'].includes(focused.tagName)&&!['checkbox','radio','button'].includes(focused.type);
  const obscured=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop),keyboard=editing&&obscured>90;
  app.classList.toggle('keyboard-open',keyboard);
  if(keyboard)app.style.setProperty('--keyboard-inset',Math.round(obscured)+'px');else app.style.removeProperty('--keyboard-inset');
 }
 function schedule(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;update();});}
 app.addEventListener('focusin',()=>{if(activeNote()&&focusedNote()){begin();update();}else schedule();});
 document.addEventListener('focusout',schedule);viewport.addEventListener('resize',schedule);viewport.addEventListener('scroll',schedule);
 window.addEventListener('resize',schedule);window.addEventListener('scroll',schedule,{passive:true});
 new MutationObserver(()=>{if(held&&!activeNote())release();schedule();}).observe(app,{attributes:true,attributeFilter:['data-screen','hidden']});
 const page=app.querySelector('#page');if(page)new MutationObserver(records=>{if(records.some(r=>r.target.classList?.contains('notes-screen')||r.target.matches?.('.page-host[data-view="notes"]'))){if(held&&!activeNote())release();schedule();}}).observe(page,{subtree:true,attributes:true,attributeFilter:['class','hidden']});
 schedule();
}
