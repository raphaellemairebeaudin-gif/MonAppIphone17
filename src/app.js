import {installAgentDrawer,installAgentKeyboard} from './core/agent-drawer.js?v=9.16';
import {setMascotMood} from './core/mascot.js?v=6.14';
import {closeActionMenu} from './core/ui.js?v=6.0';
import {installViewport} from './core/viewport.js?v=9.41';
import {signIn,signOut,currentUser,restoreSession,renewSession,handleStorageChange} from './core/auth.js';import {disableDevice} from './features/push-ui.js';import {render} from './views.js?v=9.51';
const launch=document.querySelector('#launch'),launchStatus=document.querySelector('#launch-status'),retry=document.querySelector('#launch-retry');let starting=false;
const login=document.querySelector('#login'),app=document.querySelector('#app'),form=document.querySelector('#login-form'),error=document.querySelector('#error'),root=document.querySelector('#page');const pages=new Set(['agent','life','tasks','notes','goals','profile']);let expiryTimer,checking=false,authEpoch=0,currentPage='agent',returnPage='agent';const mounted=new Map();let mountedUser=null,threadId=null,threadTitle='Mon espace';
function showLogin(){setMascotMood('neutral');launch.hidden=true;agentDrawer.close(false);closeActionMenu();++authEpoch;clearInterval(expiryTimer);app.hidden=true;app.classList.remove('agent-layout','shared-chrome','settings-layout','agent-typing','keyboard-open','drawer-open');app.inert=true;for(const el of [document.documentElement,document.body])el.classList.remove('agent-keyboard-lock','drawer-lock');for(const key of ['--agent-visible-height','--agent-visible-top','--keyboard-inset','--drawer-frozen-height'])app.style.removeProperty(key);currentPage='agent';for(const e of mounted.values())e.controller?.suspend?.();mounted.clear();mountedUser=null;threadId=null;threadTitle='Mon espace';root.replaceChildren();login.hidden=false;login.inert=false;form.reset();}
async function logout(){try{await disableDevice();}catch{if(!confirm('Impossible de désactiver les rappels de cet appareil. Se déconnecter quand même ?'))return;}const closing=signOut();showLogin();try{await closing;}catch{error.textContent='Session locale fermée. La révocation distante n’a pas pu être confirmée.';}}
function navigate(page,initialMessage=null){agentDrawer.close(false);closeActionMenu();const user=currentUser();if(!user){checkSession();return;}if(!pages.has(page))page='agent';
 if(mountedUser!==user.id){root.replaceChildren();mounted.clear();mountedUser=user.id;threadId=null;threadTitle='Mon espace';}
 if(page===currentPage&&mounted.has(page)&&!initialMessage)return;if(page==='profile'&&currentPage!=='profile')returnPage=currentPage;
 const previous=mounted.get(currentPage);if(previous){if(!previous.host.hidden){previous.scroll=root.scrollTop;previous.host.querySelectorAll('details[open]').forEach(d=>d.open=false);if(previous.host.contains(document.activeElement))document.activeElement.blur();}previous.controller?.suspend?.();previous.host.hidden=true;previous.host.inert=true;}
 currentPage=page;setMascotMood('neutral');app.classList.remove('agent-typing');app.style.removeProperty('--agent-visible-height');app.dataset.screen=page;document.querySelector('#screen-label').textContent=({agent:threadTitle,notes:'Notes',tasks:'Tâches',goals:'Objectifs',life:'Ma vie',profile:'Paramètres'})[page];app.classList.toggle('agent-layout',page==='agent');app.classList.toggle('shared-chrome',page!=='profile');app.classList.toggle('settings-layout',page==='profile');
 for(const b of document.querySelectorAll('nav button')){if(b.dataset.page===page)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
 let entry=mounted.get(page);const reusable=['agent','notes','tasks'].includes(page);
 if(entry&&!reusable){entry.host.remove();mounted.delete(page);entry=null;}
 if(!entry){const host=document.createElement('div');host.className='page-host';host.dataset.view=page;root.append(host);entry={host,scroll:0};mounted.set(page,entry);entry.controller=render(page,host,user,logout,navigate,initialMessage,()=>navigate(returnPage),threadId);}
 else {entry.host.hidden=false;entry.host.inert=false;if(initialMessage)entry.controller?.submit?.(initialMessage);entry.controller?.resume?.();}
 entry.host.hidden=false;entry.host.inert=false;root.scrollTop=entry.scroll;
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&page!=='agent')entry.host.animate?.([{opacity:.82,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],{duration:160,easing:'ease-out'});
}
function openSession(){login.hidden=true;launch.hidden=true;app.inert=false;app.hidden=false;const requested=new URLSearchParams(location.search).get('page');navigate(['tasks','goals','life'].includes(requested)?requested:'agent');if(requested)history.replaceState(null,'',location.pathname+location.hash);clearInterval(expiryTimer);expiryTimer=setInterval(checkSession,30000);scheduleReminders('open');}
async function checkSession(){if(checking||app.hidden)return;checking=true;const epoch=authEpoch;try{const user=await renewSession();if(epoch===authEpoch&&!user)showLogin();}catch{/* retry on network recovery */}finally{checking=false;}}
async function startup(){
 if(starting)return;starting=true;const epoch=++authEpoch;
 login.hidden=true;app.inert=true;app.hidden=true;launch.hidden=false;launchStatus.textContent='';retry.hidden=true;retry.disabled=true;
 try{const user=await restoreSession();if(epoch!==authEpoch)return;if(user)openSession();else showLogin();}
 catch{if(epoch===authEpoch){launchStatus.textContent='Connexion temporairement indisponible. Vérifie ton réseau.';retry.hidden=false;}}
 finally{starting=false;retry.disabled=false;}
}
retry.addEventListener('click',startup);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSession();});window.addEventListener('online',()=>{if(!app.hidden)checkSession();else if(!launch.hidden&&!starting)startup();});window.addEventListener('storage',e=>{if(handleStorageChange(e))showLogin();});
form.addEventListener('submit',async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;error.textContent='';try{++authEpoch;await signIn(form.elements.email.value,form.elements.password.value,form.elements.remember.checked);form.reset();openSession();}catch{error.textContent='Connexion impossible. Vérifie tes identifiants et réessaie.';}finally{button.disabled=false;}});document.querySelector('nav').addEventListener('click',e=>{const button=e.target.closest('button[data-page]');if(button)navigate(button.dataset.page);});document.querySelector('#home-button').addEventListener('click',()=>agentDrawer.open());document.querySelector('#profile-button').addEventListener('click',()=>navigate('profile'));if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

function selectThread(id,title='Mon espace'){if(id===threadId){navigate('agent');return;}const old=mounted.get('agent');if(old?.controller?.isBusy?.()){alert('Une réponse est en cours. Termine-la avant de changer de discussion.');return;}if(old){old.controller?.suspend?.();old.host.remove();mounted.delete('agent');}threadId=id;threadTitle=id?title:'Mon espace';navigate('agent');}
const agentDrawer=installAgentDrawer(app,navigate,selectThread,()=>threadId,()=>currentUser()?.id,id=>id!==threadId||!mounted.get('agent')?.controller?.isBusy?.(),id=>{if(threadId===id)selectThread(null);});installAgentKeyboard(app);installViewport(app);for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>{if(!app.hidden)e.preventDefault();},{passive:false});document.addEventListener('touchmove',e=>{if(!app.hidden&&e.touches.length>1)e.preventDefault();},{passive:false});document.addEventListener('dblclick',e=>{if(!app.hidden&&!e.target.closest('.chat-log .bubble,.notes-screen,input,textarea,[contenteditable=true]'))e.preventDefault();},{passive:false});startup();
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.type==='notification-navigation'&&['tasks','goals','life'].includes(e.data.page)&&currentUser())navigate(e.data.page);});

// Distinguish touch focus from keyboard navigation, including iPad/iPhone keyboards.
document.addEventListener('keydown',e=>{if(e.key==='Tab')document.documentElement.classList.add('keyboard-navigation');},true);
document.addEventListener('pointerdown',()=>document.documentElement.classList.remove('keyboard-navigation'),{capture:true,passive:true});

 // Apple Reminders: foreground launch, successful task writes, and safe return handling.
 import {data as syncData} from './core/data.js?v=9.51';
 import {sessionIdentity as syncIdentity} from './core/auth.js';
 let remindersTimer,remindersRunning=false,remindersDirty=false,remindersOpen=false,remindersOwner='',remindersLaunchAt=0;
 const isRemindersDevice=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const launchStampKey=uid=>'mon-espace.reminders-launch:'+uid;
 function lastRemindersLaunch(uid){try{return Math.max(remindersLaunchAt,Number(sessionStorage.getItem(launchStampKey(uid)))||0);}catch{return remindersLaunchAt;}}
 async function syncReminders(){
  if(remindersRunning||document.hidden||app.hidden||(!remindersDirty&&!remindersOpen))return;
  remindersRunning=true;const identity=syncIdentity(),dirty=remindersDirty,opening=remindersOpen;
  remindersDirty=remindersOpen=false;let failed=false;
  try{
   if(!identity||identity.uid!==remindersOwner)return;
   if(!dirty&&opening&&Date.now()-lastRemindersLaunch(identity.uid)<120000)return;
   const rows=await syncData('reminders_bridge_keys','?select=last_synced_at&limit=1');
   const now=syncIdentity();
   if(!now||now.uid!==identity.uid||now.generation!==identity.generation)return;
   if(!rows?.[0]?.last_synced_at)return;
   if(document.hidden){remindersDirty=remindersDirty||dirty;return;}
   remindersLaunchAt=Date.now();
   try{sessionStorage.setItem(launchStampKey(identity.uid),String(remindersLaunchAt));}catch{}
   location.href='shortcuts://run-shortcut?name='+encodeURIComponent('Mon espace');
  }catch{failed=true;if(syncIdentity()?.uid===identity?.uid)remindersDirty=remindersDirty||dirty;}
  finally{remindersRunning=false;if(!failed&&remindersDirty&&!document.hidden&&navigator.onLine)scheduleReminders('write');}
 }
 function scheduleReminders(reason='write'){
  if(!isRemindersDevice()||app.hidden)return;
  const uid=syncIdentity()?.uid;if(!uid)return;
  if(remindersOwner!==uid){remindersOwner=uid;remindersDirty=remindersOpen=false;remindersLaunchAt=0;}
  if(reason==='write')remindersDirty=true;
  else if(Date.now()-lastRemindersLaunch(uid)>=120000)remindersOpen=true;
  if(!remindersDirty&&!remindersOpen)return;
  clearTimeout(remindersTimer);remindersTimer=setTimeout(syncReminders,850);
 }
 window.addEventListener('mon-espace:tasks-changed',()=>scheduleReminders('write'));
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTimeout(remindersTimer);return;}
  if(!app.hidden){if(currentPage==='tasks')mounted.get('tasks')?.controller?.resume?.();scheduleReminders('open');}
 });
 window.addEventListener('pageshow',e=>{if(e.persisted)scheduleReminders('open');});
 window.addEventListener('online',()=>{if(remindersDirty||remindersOpen)scheduleReminders('open');});
 // iOS suspends standalone web apps on exit; do not attempt external navigation in pagehide.
