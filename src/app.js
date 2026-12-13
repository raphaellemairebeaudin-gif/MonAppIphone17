import './core/figma-press.js?v=11.14';
import './features/app-icon.js?v=9.83';
import {installAgentDrawer,installAgentKeyboard} from './core/agent-drawer.js?v=11.14';
import {setMascotMood,animateIn} from './core/identity.js?v=10.8';
import {closeActionMenu} from './core/ui.js?v=6.0';
import {installViewport} from './core/viewport.js?v=9.41';
import {signIn,signOut,currentUser,restoreSession,renewSession,handleStorageChange} from './core/auth.js';import {disableDevice,restorePushPreferences} from './features/push-ui.js?v=10.14';import {resumeBankLink,recoverBank} from './features/bank-connector.js?v=9.78';
import {render} from './views.js?v=11.11';
import {icon as headerIcon} from './core/icons.js?v=9.64';
const launch=document.querySelector('#launch'),launchStatus=document.querySelector('#launch-status'),retry=document.querySelector('#launch-retry');let starting=false;
const login=document.querySelector('#login'),app=document.querySelector('#app'),form=document.querySelector('#login-form'),error=document.querySelector('#error'),root=document.querySelector('#page');const pages=new Set(['agent','tasks','finance','profile']);let expiryTimer,checking=false,authEpoch=0,currentPage='agent';const mounted=new Map();let preloadTimer=0,preloadEpoch=0;let mountedUser=null,threadId=null,threadTitle='Mon espace';
// Settings is an independent opaque modal surface, outside the sliding app.
const settingsOverlay=document.createElement('section');settingsOverlay.id='settings-overlay';settingsOverlay.hidden=true;settingsOverlay.setAttribute('role','dialog');settingsOverlay.setAttribute('aria-modal','true');settingsOverlay.setAttribute('aria-label','Paramètres');settingsOverlay.tabIndex=-1;
const settingsContent=document.createElement('div');settingsContent.className='settings-overlay-content';settingsOverlay.append(settingsContent);document.body.append(settingsOverlay);
let settingsEpoch=0,settingsFrame=0,settingsMotion=null,settingsClosing=false;
const reduceSettingsMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||typeof settingsOverlay.animate!=='function';
function stopSettingsMotion(){settingsMotion?.cancel();settingsMotion=null;}
function closeSettings(restore=true){
 if(settingsClosing&&restore)return;
 const epoch=++settingsEpoch;cancelAnimationFrame(settingsFrame);settingsFrame=0;stopSettingsMotion();settingsClosing=true;
 if(settingsOverlay.contains(document.activeElement))document.activeElement.blur();
 const returnToMenu=restore&&!app.hidden&&!settingsOverlay.hidden;
 if(returnToMenu){agentDrawer.restoreBehindSettings();app.inert=true;}else agentDrawer.close(false,true);
 function finish(){if(epoch!==settingsEpoch)return;stopSettingsMotion();settingsOverlay.hidden=true;settingsContent.replaceChildren();settingsOverlay.style.removeProperty('--settings-visible-height');settingsOverlay.style.removeProperty('--settings-visible-top');settingsOverlay.removeAttribute('aria-busy');settingsClosing=false;if(returnToMenu){agentDrawer.activateRestored();}else{app.inert=app.hidden;if(restore&&!app.hidden)document.querySelector('#home-button')?.focus({preventScroll:true});}}
 if(!restore||settingsOverlay.hidden||reduceSettingsMotion()){finish();return;}
 app.inert=true;settingsOverlay.setAttribute('aria-busy','true');
 // Reveal the already-restored menu as the settings sheet slides down.
 settingsMotion=settingsContent.animate([{transform:'translateY(0)'},{transform:'translateY(100%)'}],{duration:230,easing:'ease-out',fill:'both'});
 settingsMotion.finished.then(finish,()=>{});
}
function syncSettingsViewport(){if(settingsOverlay.hidden)return;const v=window.visualViewport;if(v){settingsOverlay.style.setProperty('--settings-visible-height',Math.round(v.height)+'px');settingsOverlay.style.setProperty('--settings-visible-top',Math.max(0,Math.round(v.offsetTop))+'px');}}
window.visualViewport?.addEventListener('resize',syncSettingsViewport);window.visualViewport?.addEventListener('scroll',syncSettingsViewport);
settingsOverlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closeSettings();return;}if(e.key==='Tab'){const controls=[...settingsOverlay.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,a[href]')].filter(el=>el.getClientRects().length);if(!controls.length){e.preventDefault();return;}if(e.shiftKey&&(document.activeElement===controls[0]||document.activeElement===settingsOverlay)){e.preventDefault();controls.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0].focus();}}});
function openSettings(initial={}){
 if(!settingsOverlay.hidden)return;const user=currentUser();if(!user){checkSession();return;}
 document.activeElement?.blur();const epoch=++settingsEpoch;stopSettingsMotion();settingsClosing=false;
 render('profile',settingsContent,user,logout,navigate,null,()=>closeSettings(),threadId,initial);
 settingsOverlay.hidden=false;settingsContent.scrollTop=0;syncSettingsViewport();settingsOverlay.focus({preventScroll:true});app.inert=true;
 if(!reduceSettingsMotion()){
  settingsMotion=settingsContent.animate([{transform:'translateY(100%)'},{transform:'translateY(0)'}],{duration:300,easing:'cubic-bezier(.22,.8,.22,1)',fill:'both'});
  const motion=settingsMotion;motion.finished.then(()=>{if(epoch===settingsEpoch&&settingsMotion===motion)stopSettingsMotion();},()=>{});
 }
 // Keep the real menu in place behind the sheet throughout both transitions.
 agentDrawer.restoreBehindSettings();app.inert=true;
}
function showLogin(){cancelPreload();closeSettings(false);setMascotMood('neutral');launch.hidden=true;agentDrawer.close(false);closeActionMenu();++authEpoch;clearInterval(expiryTimer);app.hidden=true;app.classList.remove('agent-layout','shared-chrome','settings-layout','agent-typing','keyboard-open','drawer-open');app.inert=true;for(const el of [document.documentElement,document.body])el.classList.remove('agent-keyboard-lock','drawer-lock');for(const key of ['--agent-visible-height','--agent-visible-top','--keyboard-inset','--drawer-frozen-height'])app.style.removeProperty(key);currentPage='agent';for(const e of mounted.values())e.controller?.suspend?.();mounted.clear();mountedUser=null;threadId=null;threadTitle='Mon espace';root.replaceChildren();login.hidden=false;login.inert=false;form.reset();}
async function logout(){try{/* ne pas désabonner la PWA principale */}catch{if(!confirm('Impossible de désactiver les rappels de cet appareil. Se déconnecter quand même ?'))return;}const closing=signOut();showLogin();try{await closing;}catch{error.textContent='Session locale fermée. La révocation distante n’a pas pu être confirmée.';}}
// A single physical glass indicator travels between the actual tab centers.
const navGlassState={ready:false,motion:null,x:0};
function updateNavGlass(page,animate=true){
 const nav=app.querySelector('nav'),glass=nav?.querySelector('.nav-glass-indicator');if(!nav||!glass)return;
 const buttons=[...nav.querySelectorAll('button[data-page]')],target=buttons.find(b=>b.dataset.page===page);
 for(const b of buttons){if(b===target)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 if(!target||!nav.clientWidth){navGlassState.motion?.cancel();navGlassState.motion=null;glass.hidden=true;navGlassState.ready=false;return;}
 glass.hidden=false;
 const width=glass.offsetWidth,x=target.offsetLeft+(target.offsetWidth-width)/2;
 let previous=navGlassState.x,sx=1,sy=1;
 if(navGlassState.motion){try{const matrix=new DOMMatrixReadOnly(getComputedStyle(glass).transform);previous=matrix.m41;sx=matrix.a;sy=matrix.d;}catch{}navGlassState.motion.cancel();navGlassState.motion=null;}
 const move=navGlassState.ready&&animate&&(Math.abs(previous-x)>.5||Math.abs(sx-1)>.01)&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&glass.animate;
 const transform=(p,w=1,h=1)=>'translate3d('+p+'px,0,0) scale('+w+','+h+')';
 glass.style.transform=transform(x);navGlassState.x=x;
 if(move){
  const distance=Math.abs(x-previous),direction=Math.sign(x-previous)||1,stretch=Math.min(1.85,1+distance/105),squash=Math.max(.84,1-distance/900),overshoot=Math.min(6,distance*.035);
  // The leading edge stretches toward the destination while the trailing edge catches up.
  const lead=Math.min(distance*.30,width*(stretch-1)/2);
  const a=glass.animate([
   {transform:transform(previous,sx,sy),offset:0,easing:'cubic-bezier(.18,.72,.3,1)'},
   {transform:transform(previous+direction*lead,stretch,squash),offset:.25,easing:'cubic-bezier(.35,0,.25,1)'},
   {transform:transform(previous+(x-previous)*.72,1+(stretch-1)*.78,Math.min(.96,squash+.035)),offset:.61,easing:'ease-out'},
   {transform:transform(x+direction*overshoot,1.10,.96),offset:.84,easing:'ease-out'},
   {transform:transform(x),offset:1}
  ],{duration:365,easing:'linear'});
  navGlassState.motion=a;a.finished.then(()=>{if(navGlassState.motion===a)navGlassState.motion=null;},()=>{});
 }
 navGlassState.ready=true;
}
window.addEventListener('resize',()=>{if(!app.hidden)updateNavGlass(app.dataset.screen,false)},{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!app.hidden)updateNavGlass(app.dataset.screen,false)});
function navigate(page,initialMessage=null){if(page==='life')page='gym';if(page==='profile'){openSettings(initialMessage||{});return;}if(!settingsOverlay.hidden&&page!=='agent')closeSettings(false);agentDrawer.close(false);closeActionMenu();const user=currentUser();if(!user){checkSession();return;}if(!pages.has(page))page='agent';
 if(mountedUser!==user.id){cancelPreload();root.replaceChildren();mounted.clear();mountedUser=user.id;threadId=null;threadTitle='Mon espace';}
 if(page===currentPage&&mounted.has(page)&&!initialMessage)return;
 const previous=mounted.get(currentPage);if(previous){if(!previous.host.hidden){previous.scroll=root.scrollTop;previous.host.querySelectorAll('details[open]').forEach(d=>d.open=false);if(previous.host.contains(document.activeElement))document.activeElement.blur();}previous.controller?.suspend?.();previous.host.hidden=true;previous.host.inert=true;}
 const order=['tasks','finance','agent','notes','gym','goals'];const direction=order.indexOf(page)>=order.indexOf(currentPage)?1:-1;currentPage=page;setMascotMood('neutral');app.classList.remove('agent-typing');app.style.removeProperty('--agent-visible-height');app.dataset.screen=page;document.querySelector('#screen-label').textContent=({agent:threadTitle,notes:'Notes',tasks:'Tâches',goals:'Objectifs',finance:'Finances',gym:'Gym',profile:'Paramètres'})[page];app.classList.toggle('agent-layout',page==='agent');app.classList.toggle('shared-chrome',page!=='profile');app.classList.toggle('settings-layout',page==='profile');
 updateNavGlass(page);
 let entry=mounted.get(page);const reusable=['agent','notes','tasks','finance','goals','gym'].includes(page);
 if(entry&&!reusable){entry.host.remove();mounted.delete(page);entry=null;}
 if(!entry){const host=document.createElement('div');host.className='page-host';host.dataset.view=page;root.append(host);entry={host,scroll:0};mounted.set(page,entry);entry.controller=render(page,host,user,logout,navigate,initialMessage,()=>navigate('agent'),threadId);}
 else {entry.host.hidden=false;entry.host.inert=false;if(initialMessage)entry.controller?.submit?.(initialMessage);entry.controller?.resume?.();}
 entry.host.hidden=false;entry.host.inert=false;root.scrollTop=entry.scroll;
 syncHeader();
}
const homeButton=document.querySelector('#home-button'),menuSymbol=homeButton.firstElementChild.cloneNode(true);
function syncHeader(){const back=currentPage==='finance'&&!!mounted.get('finance')?.controller?.canGoBack?.();if(homeButton.dataset.back!==String(back)){homeButton.dataset.back=String(back);homeButton.replaceChildren(back?headerIcon('back'):menuSymbol.cloneNode(true));homeButton.setAttribute('aria-label',back?'Retour aux finances':'Ouvrir la navigation');if(back){homeButton.removeAttribute('aria-haspopup');homeButton.removeAttribute('aria-expanded');}else{homeButton.setAttribute('aria-haspopup','dialog');homeButton.setAttribute('aria-expanded','false');}}const b=document.querySelector('#profile-button');b.setAttribute('aria-label',({agent:'Nouvelle discussion',tasks:'Nouvelle tâche',notes:'Nouvelle note',finance:'Gérer les comptes',gym:'Entraînements',goals:'Objectifs'})[currentPage]||'Paramètres');}
function cancelPreload(){++preloadEpoch;clearTimeout(preloadTimer);}
function preloadPages(){cancelPreload();const epoch=preloadEpoch,uid=currentUser()?.id;if(!uid)return;const queue=['finance','agent','tasks'];function next(){if(epoch!==preloadEpoch||app.hidden||document.hidden||currentUser()?.id!==uid||mountedUser!==uid)return;if(!settingsOverlay.hidden||app.classList.contains('agent-typing')||app.classList.contains('note-typing')||mounted.get('agent')?.controller?.isBusy?.()){preloadTimer=setTimeout(next,1200);return;}const page=queue.shift();if(!page)return;if(!mounted.has(page)){const host=document.createElement('div');host.className='page-host';host.dataset.view=page;host.hidden=true;host.inert=true;root.append(host);const entry={host,scroll:0};mounted.set(page,entry);try{entry.controller=render(page,host,currentUser(),logout,navigate,null,()=>navigate('agent'),threadId);}catch{host.remove();mounted.delete(page);}}if(queue.length)preloadTimer=setTimeout(next,900);}preloadTimer=setTimeout(next,400);}
function openSession(){/* restauration des rappels réservée à la version principale */closeSettings(false);login.hidden=true;launch.hidden=true;app.inert=false;app.hidden=false;const requestedPage=new URLSearchParams(location.search).get('page');const requested=requestedPage==='life'?'gym':requestedPage;navigate(['tasks','finance'].includes(requested)?requested:'agent');if(requested)history.replaceState(null,'',location.pathname+location.hash);clearInterval(expiryTimer);expiryTimer=setInterval(checkSession,30000);preloadPages();if(new URL(location.href).searchParams.has('oauth_state_id'))resumeBankLink({onDone:data=>{if(data?.id)openSettings({connectionId:data.id});else navigate('finance');},onError:e=>alert(e.message)}).catch(e=>alert(e.message));}
async function checkSession(){if(checking||app.hidden)return;checking=true;const epoch=authEpoch;try{const user=await renewSession();if(epoch===authEpoch&&!user)showLogin();}catch{/* retry on network recovery */}finally{checking=false;}}
async function startup(){
 if(starting)return;starting=true;const epoch=++authEpoch;
 login.hidden=true;app.inert=true;app.hidden=true;launch.hidden=false;launchStatus.textContent='';retry.hidden=true;retry.disabled=true;
 try{const user=await restoreSession();if(epoch!==authEpoch)return;if(user)openSession();else showLogin();}
 catch{if(epoch===authEpoch){launchStatus.textContent='Connexion temporairement indisponible. Vérifie ton réseau.';retry.hidden=false;}}
 finally{starting=false;retry.disabled=false;}
}
retry.addEventListener('click',startup);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){checkSession();if(!app.hidden){/* restauration des rappels réservée à la version principale */preloadPages();if(settingsOverlay.hidden)mounted.get(currentPage)?.controller?.resume?.();}}else cancelPreload();});window.addEventListener('online',()=>{if(!app.hidden){checkSession();}else if(!launch.hidden&&!starting)startup();});window.addEventListener('storage',e=>{if(handleStorageChange(e))showLogin();});
form.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;error.textContent='';try{++authEpoch;await signIn(form.elements.email.value,form.elements.password.value,form.elements.remember.checked);form.reset();openSession();}catch{error.textContent='Connexion impossible. Vérifie tes identifiants et réessaie.';}finally{button.disabled=false;}});document.querySelector('nav').addEventListener('click',e=>{const button=e.target.closest('button[data-page]');if(button)navigate(button.dataset.page);});homeButton.addEventListener('click',()=>{if(currentPage==='finance'&&mounted.get('finance')?.controller?.back?.())return;agentDrawer.open();});root.addEventListener('finance-detail-state',()=>{if(currentPage==='finance')syncHeader();});document.querySelector('#profile-button').addEventListener('click',()=>{if(currentPage==='agent'){if(mounted.get('agent')?.controller?.isBusy?.()){alert('Une réponse est en cours. Termine-la avant de créer une discussion.');return;}agentDrawer.create?.();return;}const ctrl=mounted.get(currentPage)?.controller;if(ctrl?.create){ctrl.create();return;}if(currentPage==='gym'||currentPage==='goals')navigate('goals');else navigate('profile');});/* Préversion : ne pas installer un second service worker de rappels. */

function selectThread(id,title='Mon espace'){if(id===threadId){navigate('agent');return;}const old=mounted.get('agent');if(old?.controller?.isBusy?.()){alert('Une réponse est en cours. Termine-la avant de changer de discussion.');return;}if(old){old.controller?.suspend?.();old.host.remove();mounted.delete('agent');}threadId=id;threadTitle=id?title:'Mon espace';navigate('agent');}
const agentDrawer=installAgentDrawer(app,navigate,selectThread,()=>threadId,()=>currentUser()?.id,id=>id!==threadId||!mounted.get('agent')?.controller?.isBusy?.(),id=>{if(threadId===id)selectThread(null);});installAgentKeyboard(app);installViewport(app);// Responsive reversible pan. A gesture can interrupt either settling animation.
let swipe=null,suppressClick=0;
function eligibleSwipe(target){if(app.hidden||!settingsOverlay.hidden||app.classList.contains('agent-typing')||document.querySelector('dialog[open]'))return false;if(target.closest('input,textarea,select,[contenteditable],.week-strip,.chat-composer,nav,.answer-table-scroll,pre'))return false;return agentDrawer.visible||(!app.inert&&app.contains(target));}
function beginSwipe(x,y,id,target){if(!eligibleSwipe(target))return;swipe={x,y,id,initial:agentDrawer.progress,open:agentDrawer.isOpen,locked:false,lastX:x,lastTime:performance.now(),velocity:0};}
function updateSwipe(x,y,event){const s=swipe;if(!s)return;const dx=x-s.x,dy=y-s.y,now=performance.now();if(!s.locked){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.15){swipe=null;return;}if(Math.abs(dx)<6||Math.abs(dx)<Math.abs(dy)*1.15)return;const p=agentDrawer.progress;if((p<.015&&dx<0)||(p>.985&&dx>0))return;if(!agentDrawer.beginDrag()){swipe=null;return;}s.locked=true;s.initial=agentDrawer.progress;s.open=agentDrawer.isOpen;}
 if(event.cancelable)event.preventDefault();const dt=now-s.lastTime;if(dt>0){s.velocity=(x-s.lastX)/dt;s.lastTime=now;s.lastX=x;}agentDrawer.dragBy(s.initial+dx/Math.max(1,agentDrawer.width));}
function finishSwipe(cancelled=false){const s=swipe;swipe=null;if(!s?.locked)return;const p=agentDrawer.progress,v=performance.now()-s.lastTime<140?s.velocity:0,delta=p-s.initial;
 // A short deliberate swipe is sufficient, but dragging back to the origin cancels it.
 const commit=cancelled?s.open:p<=.015?false:p>=.985?true:Math.abs(delta)<.045?s.open:v>.3&&delta>0?true:v<-.3&&delta<0?false:s.open?p>.78:p>=.22;
 agentDrawer.endDrag(commit);suppressClick=performance.now()+220;}
document.addEventListener('touchstart',e=>{if(e.touches.length!==1){finishSwipe(true);return;}suppressClick=0;const t=e.touches[0];beginSwipe(t.clientX,t.clientY,t.identifier,e.target);},{capture:true,passive:true});
document.addEventListener('touchmove',e=>{if(!swipe)return;if(e.touches.length!==1){finishSwipe(true);return;}const t=e.touches[0];if(t.identifier===swipe.id)updateSwipe(t.clientX,t.clientY,e);},{capture:true,passive:false});
document.addEventListener('touchend',e=>{if(!swipe)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===swipe.id);if(!t)return;if(!swipe.locked)updateSwipe(t.clientX,t.clientY,e);if(swipe?.locked&&e.cancelable)e.preventDefault();finishSwipe();},{capture:true,passive:false});
document.addEventListener('touchcancel',()=>finishSwipe(true),{capture:true,passive:true});
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0){suppressClick=0;beginSwipe(e.clientX,e.clientY,e.pointerId,e.target);}},{capture:true});
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&swipe?.id===e.pointerId)updateSwipe(e.clientX,e.clientY,e);},{capture:true});
document.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'&&swipe?.id===e.pointerId)finishSwipe();},{capture:true});
document.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse'&&swipe?.id===e.pointerId)finishSwipe(true);},{capture:true});
document.addEventListener('click',e=>{if(performance.now()<suppressClick&&e.detail){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>{if(!app.hidden)e.preventDefault();},{passive:false});document.addEventListener('touchmove',e=>{if(!app.hidden&&e.touches.length>1)e.preventDefault();},{passive:false});document.addEventListener('dblclick',e=>{if(!app.hidden&&!e.target.closest('.chat-log .bubble,.notes-screen,input,textarea,[contenteditable=true]'))e.preventDefault();},{passive:false});startup();
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='notification-navigation'&&['tasks','goals','gym','life','agent'].includes(e.data.page)&&currentUser()){if(e.data.page==='agent'){if(threadId!==null)selectThread(null);else navigate('agent');mounted.get('agent')?.controller?.showAdvice?.();}else navigate(e.data.page);}});

// Distinguish touch focus from keyboard navigation, including iPad/iPhone keyboards.
document.addEventListener('keydown',e=>{if(e.key==='Tab')document.documentElement.classList.add('keyboard-navigation');},true);
document.addEventListener('pointerdown',()=>document.documentElement.classList.remove('keyboard-navigation'),{capture:true,passive:true});


window.addEventListener('online',()=>{});
