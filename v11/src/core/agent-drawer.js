import {listThreads,newThread,deleteThread} from './threads.js?v=10.0';
import {bindThreadPress} from './thread-press.js?v=9.5';
import {icon} from './icons.js?v=9.64';
export function installAgentDrawer(app,navigate,selectThread,getThread,getUser,canDeleteThread,onThreadDeleted){
 const drawer=document.createElement('aside');drawer.className='agent-drawer';drawer.hidden=true;drawer.inert=true;drawer.setAttribute('role','dialog');drawer.tabIndex=-1;drawer.setAttribute('aria-modal','true');drawer.setAttribute('aria-label','Navigation');
 const scroll=document.createElement('div');scroll.className='drawer-scroll';drawer.append(scroll);
 const heading=document.createElement('h2');heading.textContent='Mon espace';scroll.append(heading);
 const label=document.createElement('p');label.className='drawer-label';label.textContent='ONGLETS';scroll.append(label);
 const items=document.createElement('div');items.className='drawer-items';scroll.append(items);
 const trigger=app.querySelector('#home-button');let opened=false,timer=0,revision=0,rows=[],creating=false,frozen=null,contextMenu=null,deleting=false,pressCancels=[];
 function keepStill(){if(!opened||!frozen)return;for(const [el,top,left] of frozen.positions){if(el.scrollTop!==top)el.scrollTop=top;if(el.scrollLeft!==left)el.scrollLeft=left;}if(window.scrollY!==frozen.y||window.scrollX!==frozen.x)window.scrollTo(frozen.x,frozen.y);}
 function freeze(){const targets=[app,...app.querySelectorAll('#page,.chat-log')];frozen={positions:targets.map(el=>[el,el.scrollTop,el.scrollLeft]),x:window.scrollX,y:window.scrollY};app.style.setProperty('--drawer-frozen-height',app.getBoundingClientRect().height+'px');for(const el of targets)el.addEventListener('scroll',keepStill,{passive:true});window.addEventListener('scroll',keepStill,{passive:true});}
 function unfreeze(){if(!frozen)return;for(const [el,top,left] of frozen.positions){el.removeEventListener('scroll',keepStill);el.scrollTop=top;el.scrollLeft=left;}window.removeEventListener('scroll',keepStill);const {x,y}=frozen;frozen=null;app.style.removeProperty('--drawer-frozen-height');window.scrollTo(x,y);}
 const shade=document.createElement('button');shade.className='drawer-shade';shade.type='button';shade.setAttribute('aria-label','Fermer la navigation');shade.hidden=true;document.body.insertBefore(drawer,app);document.body.append(shade);
 // One progress value drives the panel and its background blur, including reversal.
 let progress=0,motionFrame=0,dragging=false;
 const clamp=v=>Math.max(0,Math.min(1,v));
 function paint(v){progress=clamp(v);drawer.style.transform='translate3d('+((progress-1)*100)+'%,0,0)';shade.style.setProperty('--drawer-blur',(progress*24).toFixed(2)+'px');shade.style.setProperty('--drawer-tint',(progress*.12).toFixed(3));}
 function stopMotion(){cancelAnimationFrame(motionFrame);motionFrame=0;}
 function animateTo(target,finish,immediate=false){stopMotion();const from=progress,distance=Math.abs(target-from);if(immediate||distance<.002||matchMedia('(prefers-reduced-motion: reduce)').matches){paint(target);finish();return;}const duration=Math.max(65,Math.min(175,175*distance)),start=performance.now();const tick=now=>{const t=clamp((now-start)/duration),ease=1-Math.pow(1-t,3);paint(from+(target-from)*ease);if(t<1)motionFrame=requestAnimationFrame(tick);else{motionFrame=0;finish();}};motionFrame=requestAnimationFrame(tick);}
 function reveal(){clearTimeout(timer);drawer.hidden=false;shade.hidden=false;drawer.inert=true;}
 function lock(){if(!frozen)freeze();document.body.classList.add('drawer-lock');document.documentElement.classList.add('drawer-lock');app.classList.add('drawer-open');app.inert=true;}
 function unlock(){document.body.classList.remove('drawer-lock');document.documentElement.classList.remove('drawer-lock');app.classList.remove('drawer-open');unfreeze();app.inert=app.hidden||!document.querySelector('#settings-overlay')?.hidden;}
 function hide(restore){resetSearch();drawer.hidden=true;drawer.inert=true;shade.hidden=true;paint(0);unlock();if(restore&&!app.inert&&app.classList.contains('shared-chrome'))trigger.focus({preventScroll:true});}
 function close(restore=true,immediate=false){if(drawer.hidden)return;if(!opened&&!dragging&&!immediate&&!motionFrame)return;resetSearch();closeContext();cancelPresses();opened=false;dragging=false;++revision;drawer.inert=true;trigger.setAttribute('aria-expanded','false');if(drawer.contains(document.activeElement))document.activeElement.blur();animateTo(0,()=>hide(restore),immediate);}
 function commitOpen(){const fresh=!opened;opened=true;dragging=false;lock();trigger.setAttribute('aria-expanded','true');if(fresh){scroll.scrollTop=0;resetSearch();void refresh();}animateTo(1,()=>{if(!opened||dragging)return;drawer.inert=false;drawer.focus({preventScroll:true});});}
 function beginDrag(){if(app.hidden||!app.classList.contains('shared-chrome')||contextMenu?.open||deleting)return false;stopMotion();dragging=true;reveal();cancelPresses();if(!opened&&!rows.length)draw();return true;}
 function dragBy(v){if(dragging)paint(v);}
 function endDrag(commit){if(!dragging)return;dragging=false;if(commit){commitOpen();}else{resetSearch();closeContext();cancelPresses();opened=false;++revision;drawer.inert=true;trigger.setAttribute('aria-expanded','false');animateTo(0,()=>hide(false));}}
 function go(page){resetSearch();if(page==='profile'){navigate(page);return;}close(false);navigate(page);}
 for(const [title,page] of [['Accueil','agent'],['Finances','finance'],['Tâches','tasks']]){
 const b=document.createElement('button');b.type='button';b.className='drawer-row';b.append(app.querySelector('nav [data-page='+page+'] svg').cloneNode(true),document.createTextNode(title));b.dataset.page=page;b.onclick=()=>{if(page==='agent'){close(false);selectThread(null);}else go(page);};items.append(b);}
 const section=document.createElement('section');section.className='drawer-threads';const sub=document.createElement('p');sub.className='drawer-label';sub.textContent='Clavardages';const list=document.createElement('div');list.className='drawer-thread-list';section.append(sub,list);scroll.append(section);const footer=document.createElement('div');footer.className='drawer-footer';const settings=document.createElement('button');settings.type='button';settings.className='drawer-settings';settings.setAttribute('aria-label','Paramètres');const gear=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))gear.setAttribute(k,v);const path=document.createElementNS(gear.namespaceURI,'path');path.setAttribute('d','M10 2h4l.7 2.8 2.1 1.2 2.8-.8 2 3.5-2 2.1v2.4l2 2.1-2 3.5-2.8-.8-2.1 1.2L14 22h-4l-.7-2.8-2.1-1.2-2.8.8-2-3.5 2-2.1v-2.4l-2-2.1 2-3.5 2.8.8 2.1-1.2L10 2Z');const c=document.createElementNS(gear.namespaceURI,'circle');c.setAttribute('cx','12');c.setAttribute('cy','12');c.setAttribute('r','3.2');gear.append(path,c);settings.append(gear);settings.onclick=()=>go('profile');const search=document.createElement('input');search.type='search';search.enterKeyHint='search';search.placeholder='Rechercher un clavardage';search.setAttribute('aria-label','Rechercher une discussion');const create=document.createElement('button');create.type='button';create.className='drawer-settings';create.setAttribute('aria-label','Nouvelle discussion');const pen=icon('notes');pen.querySelector('path').setAttribute('d','M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M11 13l1-4 7-7 3 3-7 7-4 1Z');create.append(pen);const tools=document.createElement('div');tools.className='drawer-top-tools';create.append(document.createTextNode('Nouvelle conversation'));tools.append(search);heading.after(tools);const searchButton=document.createElement('button');searchButton.type='button';searchButton.className='drawer-search-trigger';searchButton.setAttribute('aria-label','Rechercher');const magnifier=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.9','stroke-linecap':'round','aria-hidden':'true'}))magnifier.setAttribute(k,v);const lens=document.createElementNS(magnifier.namespaceURI,'circle');lens.setAttribute('cx','10.5');lens.setAttribute('cy','10.5');lens.setAttribute('r','6.5');const handle=document.createElementNS(magnifier.namespaceURI,'path');handle.setAttribute('d','M15.2 15.2 20 20');magnifier.append(lens,handle);searchButton.append(magnifier);let searchBaseline=0,keyboardWasVisible=false,searchResetting=false,searchEpoch=0;function resetSearch(){if(searchResetting)return;searchResetting=true;++searchEpoch;const wasActive=drawer.classList.contains('search-open');drawer.classList.remove('search-open');search.value='';if(document.activeElement===search)search.blur();drawer.style.removeProperty('--drawer-visible-height');searchBaseline=0;keyboardWasVisible=false;if(wasActive)draw();searchResetting=false;}searchButton.onclick=e=>{e.stopPropagation();++searchEpoch;searchBaseline=window.visualViewport?.height||innerHeight;keyboardWasVisible=false;drawer.classList.add('search-open');search.focus({preventScroll:true});fitDrawer();};const clearSearch=document.createElement('button');clearSearch.type='button';clearSearch.textContent='×';clearSearch.className='drawer-clear';clearSearch.setAttribute('aria-label','Fermer la recherche');clearSearch.onclick=resetSearch;search.addEventListener('blur',()=>{const epoch=searchEpoch;setTimeout(()=>{if(epoch===searchEpoch&&document.activeElement!==search&&drawer.classList.contains('search-open'))resetSearch();},220);});search.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();e.stopPropagation();resetSearch();}});tools.prepend(magnifier.cloneNode(true));tools.append(clearSearch);const combined=document.createElement('div');combined.className='drawer-combined';combined.append(searchButton,settings);footer.append(create,combined);drawer.append(footer);label.hidden=true;items.hidden=false;const main=document.createElement('button');main.type='button';main.className='drawer-row';main.append(icon('agent'),document.createTextNode('Discussion principale'));main.onclick=()=>{close(false);selectThread(null);};

 function cancelPresses(){for(const cancel of pressCancels)cancel();pressCancels=[];}
 function closeContext(){if(contextMenu?.open)contextMenu.close();}
 function openContext(t,anchor){
  if(!opened||deleting||!anchor.isConnected)return;
  closeContext();const uid=getUser(),dialog=document.createElement('dialog');contextMenu=dialog;dialog.className='thread-context';dialog.setAttribute('aria-label','Options de la discussion');
  const del=document.createElement('button');del.type='button';del.className='thread-delete';del.textContent='Supprimer la conversation';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Annuler';dialog.append(del,cancel);drawer.append(dialog);
  dialog.addEventListener('close',()=>{if(contextMenu===dialog)contextMenu=null;dialog.remove();if(opened&&anchor.isConnected)anchor.focus({preventScroll:true});},{once:true});
  dialog.addEventListener('click',e=>{if(e.target===dialog&&!deleting)dialog.close();});
  dialog.addEventListener('cancel',e=>{if(deleting)e.preventDefault();});
  cancel.onclick=()=>dialog.close();
  // Reuse the same top-layer dialog; no nested browser confirmation.
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
  function showConfirmation(){
   if(deleting||!opened||uid!==getUser()||!dialog.open)return;
   dialog.classList.add('thread-confirm');
   dialog.style.removeProperty('left');dialog.style.removeProperty('top');
   dialog.setAttribute('aria-label','Supprimer la conversation');
   const card=el('div','','thread-confirm-content');
   const h=el('h3','Supprimer la conversation ?');
   const description=el('p','La discussion « '+t.title+' » et ses messages seront supprimés définitivement.','thread-confirm-description');
   const status=el('p','','thread-confirm-status');status.setAttribute('role','status');
   const actions=el('div','','thread-confirm-actions');
   const back=el('button','Annuler','thread-confirm-cancel');back.type='button';
   const remove=el('button','Supprimer','thread-delete');remove.type='button';
   actions.append(back,remove);card.append(h,description,status,actions);dialog.replaceChildren(card);
   back.onclick=()=>{if(!deleting)dialog.close();};
   if(!canDeleteThread(t.id)){status.textContent='Une réponse est en cours. Réessaie lorsqu’elle est terminée.';remove.disabled=true;}
   remove.onclick=async()=>{
    if(deleting||!opened||uid!==getUser()||!dialog.open)return;
    if(!canDeleteThread(t.id)){status.textContent='Une réponse est en cours. Réessaie lorsqu’elle est terminée.';return;}
    deleting=true;back.disabled=remove.disabled=true;remove.textContent='Suppression…';dialog.setAttribute('aria-busy','true');status.textContent='';
    try{
     await deleteThread(t.id);
     if(uid!==getUser())return;
     if(dialog.open)dialog.close();
     rows=rows.filter(r=>r.id!==t.id);if(opened)draw();onThreadDeleted(t.id);
    }catch{
     if(uid===getUser()&&dialog.open)status.textContent='La suppression n’a pas été confirmée. Tu peux réessayer.';
    }finally{deleting=false;back.disabled=remove.disabled=false;remove.textContent='Supprimer';dialog.removeAttribute('aria-busy');}
   };
   back.focus({preventScroll:true});
  }
  del.onclick=showConfirmation;
  const rect=anchor.getBoundingClientRect();dialog.showModal();
  const w=dialog.offsetWidth,h=dialog.offsetHeight;
  dialog.style.left=Math.max(12,Math.min(rect.left+8,window.innerWidth-w-12))+'px';
  dialog.style.top=Math.max(12,Math.min(rect.bottom+4,window.innerHeight-h-12))+'px';
 }
 function draw(){cancelPresses();const term=search.value.trim().toLocaleLowerCase('fr');const current=getThread();const screen=app.dataset.screen;for(const b of items.querySelectorAll('[data-page]')){if(b.dataset.page===screen&&(screen!=='agent'||current===null))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}list.replaceChildren();const found=rows.filter(x=>x.title.toLocaleLowerCase('fr').includes(term));if(!found.length){const note=document.createElement('p');note.className='drawer-empty';note.textContent=term?'Aucun résultat.':'Aucune conversation récente';list.append(note);}let group='';for(const t of found){const b=document.createElement('button');b.type='button';b.className='drawer-row';const title=document.createElement('span');title.textContent=t.title;b.append(title);b.setAttribute('aria-label',t.title);if(screen==='agent'&&current===t.id)b.setAttribute('aria-current','page');b.setAttribute('aria-haspopup','dialog');b.title=t.title;pressCancels.push(bindThreadPress(b,anchor=>openContext(t,anchor),()=>{close(false);selectThread(t.id,t.title);}));list.append(b);}}
 async function refresh(){const rev=++revision,uid=getUser();draw();try{const result=await listThreads();if(rev!==revision||!opened||uid!==getUser())return;rows=result;draw();}catch{if(rev===revision)list.textContent='Discussions indisponibles.';}}
 scroll.addEventListener('scroll',()=>{for(const cancel of pressCancels)cancel();},{passive:true});search.oninput=()=>{closeContext();draw();};create.onclick=async()=>{if(creating)return;creating=true;create.disabled=true;const uid=getUser();try{const t=await newThread();if(uid===getUser()){close(false);selectThread(t.id,t.title);}}catch{if(opened)list.textContent='Création non confirmée. Réessaie.';else alert('Création non confirmée. Réessaie.');}finally{creating=false;create.disabled=false;}};
 shade.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});shade.addEventListener('wheel',e=>e.preventDefault(),{passive:false});
 shade.onclick=()=>close();drawer.addEventListener('click',e=>{if(drawer.classList.contains('search-open')&&!tools.contains(e.target)&&!searchButton.contains(e.target)){resetSearch();return;}if(e.target===drawer||e.target===scroll)close();});const fitDrawer=()=>{const v=window.visualViewport;if(v&&drawer.classList.contains('search-open')){const shrunk=searchBaseline-v.height>90;if(shrunk)keyboardWasVisible=true;if(keyboardWasVisible&&!shrunk&&searchBaseline-v.height<30){resetSearch();return;}drawer.style.setProperty('--drawer-visible-height',Math.round(v.height)+'px');}else drawer.style.removeProperty('--drawer-visible-height');};window.visualViewport?.addEventListener('resize',fitDrawer);document.addEventListener('visibilitychange',()=>{if(document.hidden)resetSearch();});window.addEventListener('pagehide',resetSearch);fitDrawer();
 function open(){if(opened&&!dragging||app.hidden||!app.classList.contains('shared-chrome'))return;document.activeElement?.blur();stopMotion();reveal();commitOpen();}
 document.addEventListener('keydown',e=>{if(!opened||drawer.inert||contextMenu?.open)return;if(e.key==='Escape'){e.preventDefault();if(drawer.classList.contains('search-open'))resetSearch();else close();}if(e.key==='Tab'){const buttons=[...drawer.querySelectorAll('button,input')].filter(b=>!b.disabled&&b.getClientRects().length);if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
 function restoreBehindSettings(){stopMotion();resetSearch();reveal();opened=true;dragging=false;lock();trigger.setAttribute('aria-expanded','true');draw();paint(1);drawer.inert=true;}
 function activateRestored(){if(!opened||drawer.hidden)return;app.inert=true;drawer.inert=false;drawer.focus({preventScroll:true});void refresh();}
 return {open,close,beginDrag,dragBy,endDrag,restoreBehindSettings,activateRestored,get progress(){return progress},get isOpen(){return opened},get visible(){return !drawer.hidden},get panel(){return drawer},get width(){return drawer.offsetWidth||app.clientWidth||innerWidth},create:()=>create.click()};
}
// One owner of the Agent viewport. Follow the visible keyboard boundary, not document scroll.
export function installAgentKeyboard(app){
 const viewport=window.visualViewport;let frame=0,baseline=0,hadKeyboard=false,held=false,log=null,followBottom=false,lastHeight=0;
 const eligible=()=>!app.hidden&&app.classList.contains('agent-layout')&&!app.classList.contains('drawer-open');
 const focused=()=>document.activeElement?.matches('.chat-composer textarea');
 function reset(){held=false;hadKeyboard=false;baseline=0;log=null;followBottom=false;lastHeight=0;if(app.classList.contains('agent-typing'))app.classList.remove('agent-typing');app.style.removeProperty('--agent-visible-height');app.style.removeProperty('--agent-visible-top');document.documentElement.classList.remove('agent-keyboard-lock');document.body.classList.remove('agent-keyboard-lock');}
 function begin(){if(!eligible()||held)return;held=true;hadKeyboard=false;baseline=viewport?.height||window.innerHeight;log=app.querySelector('.page-host:not([hidden]) .chat-log');followBottom=true;lastHeight=0;app.classList.add('agent-typing');document.documentElement.classList.add('agent-keyboard-lock');document.body.classList.add('agent-keyboard-lock');}
 function update(){
  if(!eligible()){if(held)reset();return;}
  const editing=focused();
  if(editing&&!held)begin();
  if(!held)return;
  const height=viewport?.height||window.innerHeight,top=Math.max(0,viewport?.offsetTop||0);
  const shrunk=baseline-height>90||window.innerHeight-height>90;
  if(shrunk)hadKeyboard=true;
  if((hadKeyboard&&!shrunk)||(!editing&&!shrunk)){if(editing)document.activeElement.blur();reset();return;}
  app.style.setProperty('--agent-visible-height',Math.round(height)+'px');app.style.setProperty('--agent-visible-top',Math.round(top)+'px');
  if(window.scrollY||window.scrollX)window.scrollTo(0,0);
  if(log&&log.isConnected&&followBottom&&height!==lastHeight){log.scrollTop=log.scrollHeight;requestAnimationFrame(()=>{if(held&&followBottom&&log?.isConnected)log.scrollTop=log.scrollHeight;});}lastHeight=height;
 }
 function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(update);}
 app.addEventListener('focusin',e=>{if(e.target.matches('.chat-composer textarea')){begin();update();}});
 document.addEventListener('focusout',schedule);viewport?.addEventListener('resize',schedule);viewport?.addEventListener('scroll',schedule);window.addEventListener('resize',schedule);
 app.addEventListener('touchstart',e=>{if(held&&log?.contains(e.target))followBottom=false;},{passive:true,capture:true});app.addEventListener('wheel',e=>{if(held&&log?.contains(e.target))followBottom=false;},{passive:true,capture:true});
 // Leaving the screen or opening the drawer must release the document lock.
 new MutationObserver(()=>{if(held&&!eligible())reset();}).observe(app,{attributes:true,attributeFilter:['class','hidden']});
 return schedule;
}
