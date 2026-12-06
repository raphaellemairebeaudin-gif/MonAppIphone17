// The Notes save row follows the keyboard's actual visible bottom.
// Leave the editor in document flow; never translate or refocus it.
export function installViewport(app){
 const viewport=window.visualViewport;if(!viewport)return;
 let frame=0,noteBaseline=0,noteHeight=0,noteKeyboard=false;
 const activeNote=()=>app.dataset.screen==='notes'&&!app.hidden&&app.querySelector('.page-host[data-view="notes"]:not([hidden]) .editing-note');
 const clearNote=()=>{
  if(!noteBaseline&&!noteHeight&&!noteKeyboard)return;
  noteBaseline=0;noteHeight=0;noteKeyboard=false;app.style.removeProperty('--note-visible-height');
 };
 function update(){
  if(frame)return;
  frame=requestAnimationFrame(()=>{
   frame=0;
   if(app.classList.contains('agent-layout')){clearNote();app.classList.remove('keyboard-open');app.style.removeProperty('--keyboard-inset');return;}
   const focused=document.activeElement;
   const editing=focused&&['INPUT','TEXTAREA','SELECT'].includes(focused.tagName)&&!['checkbox','radio','button'].includes(focused.type);
   if(activeNote()){
    const portal=document.querySelector('body > .note-save-portal');
    const rect=app.getBoundingClientRect();
    const height=viewport.height;
    const visibleBottom=height+viewport.offsetTop;
    if(!noteBaseline){noteBaseline=Math.max(window.innerHeight,height,rect.height);app.style.removeProperty('--keyboard-inset');}
    const shrink=noteBaseline-height;
    // Follow both resize and pan events, even during focus transfer.
    const next=shrink>90||((editing||noteKeyboard)&&shrink>3);
    if(next){
     const available=Math.max(0,Math.round(height));
     if(available!==noteHeight){noteHeight=available;app.style.setProperty('--note-visible-height',available+'px');}
    }else{
     noteBaseline=Math.max(window.innerHeight,height);
     if(noteHeight){noteHeight=0;app.style.removeProperty('--note-visible-height');}
    }
    if(next!==noteKeyboard||app.classList.contains('keyboard-open')!==next){
     noteKeyboard=next;app.classList.toggle('keyboard-open',next);
    }
    // Fixed anchor has no transform. Its child moves on the compositor,
    // independently of the editor's scroll position and layout height.
    if(portal){
     const anchorTop=portal.getBoundingClientRect().top;
     const y=Math.round(visibleBottom-anchorTop);
     const value=y+'px';
     if(portal.style.getPropertyValue('--note-save-y')!==value)portal.style.setProperty('--note-save-y',value);
     portal.classList.toggle('note-save-keyboard',next);
    }
    return;
   }
   clearNote();
   const obscured=Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop);
   const keyboard=editing&&obscured>90;
   app.classList.toggle('keyboard-open',keyboard);
   if(keyboard)app.style.setProperty('--keyboard-inset',Math.round(obscured)+'px');else app.style.removeProperty('--keyboard-inset');
  });
 }
 viewport.addEventListener('resize',update);viewport.addEventListener('scroll',update);
 window.addEventListener('resize',update);window.addEventListener('scroll',update,{passive:true});document.addEventListener('focusin',update);document.addEventListener('focusout',update);
 new MutationObserver(update).observe(app,{attributes:true,attributeFilter:['data-screen','hidden']});
 const page=app.querySelector('#page');if(page)new MutationObserver(records=>{if(records.some(r=>r.target.classList?.contains('notes-screen')))update();}).observe(page,{subtree:true,attributes:true,attributeFilter:['class']});
 update();
}
