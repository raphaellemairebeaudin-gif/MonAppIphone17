import * as db from './core/db.js?v=246';
import { h, icon, applyTheme, disposeSheets, sheet } from './core/ui.js?v=246';
import * as home from './features/home/view.js?v=277';

import * as tasks from './features/tasks/view.js?v=273';
const views={home,tasks,organisation:{render(ctx){
 ctx.setHead('Organisation','');
 const root=h('section',{class:'today-content integrated-page'});ctx.main.append(root);
 const heading=(label,route)=>h('div',{class:'integrated-heading'},h('h2',{},label),h('a',{href:route},'Tout voir',icon('chevron-right')));
 const draw=()=>{
  const list=tasks.todayTasks(),notes=db.all('note').sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,4);
  root.replaceChildren(heading('Mes tâches','#/tasks'),h('div',{class:'today-list'},h('p',{class:'integrated-caption'},'Aujourd’hui'),...(list.length?list.map(t=>tasks.taskRow(t,{compact:true})):[h('p',{class:'integrated-caption'},'Tout est à jour')])),heading('Mes notes','#/notes/all'),h('div',{class:'integrated-notes'},...(notes.length?notes.map(n=>h('a',{class:'integrated-note',href:'#/notes/'+n.id},icon('notes'),h('strong',{},n.data.title||'Sans titre'),h('small',{},'Ouvrir la note'))):[h('p',{class:'integrated-caption'},'Aucune note')])));
 };
 ctx.setFab(()=>sheet('Ajouter',close=>h('div',{class:'notes-options'},h('button',{class:'notes-option-row',onclick:()=>{close();tasks.edit();}},icon('checklist'),'Nouvelle tâche'),h('button',{class:'notes-option-row',onclick:()=>{close();window.appNavigate('#/notes/new~~');}},icon('notes'),'Nouvelle note'),h('button',{class:'notes-option-row',onclick:async()=>{close();const m=await loaders.notes();m.quickFolder();}},icon('folder'),'Nouveau dossier'))));
 ctx.onData(draw);draw();const timer=setInterval(draw,60000);ctx.onLeave(()=>clearInterval(timer));
}}};
const loaders={train:()=>import('./features/training/view.js?v=276'),notes:()=>import('./features/notes/view.js?v=276'),budget:()=>import('./features/budget/view.js?v=260'),supp:()=>import('./features/supplements/view.js?v=252'),settings:()=>import('./features/settings/view.js?v=280')};
let routeGeneration=0;
const root = document.getElementById('app');

window.addEventListener('error', (e) => {
  if (root && !root.children.length) {
    root.replaceChildren(h('p', { class: 'err', style: { padding: '24px' } }, 'Erreur : ' + (e.message || 'inconnue')));
  }
});

// Demander le mode portrait lorsque le navigateur le permet.
// iOS peut ignorer cette demande pour une application web installée.
async function requestPortraitOrientation() {
  try {
    if (screen.orientation && typeof screen.orientation.lock === 'function') {
      await screen.orientation.lock('portrait');
    }
  } catch (_) {
    // Certains navigateurs, notamment Safari sur iPhone, refusent le verrouillage.
  }
}

applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

if ('serviceWorker' in navigator) {
  // Ne pas recharger automatiquement lors d'une mise à jour :
  // une recharge détruirait les formulaires ouverts après un retour d'arrière-plan.
  // La nouvelle version sera utilisée au prochain véritable démarrage.
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch(() => {});
}

let session = null;
let ui = null;
let current = 'home';
const groupFor=name=>['train','supp'].includes(name)?'gym':['tasks','notes'].includes(name)?'organisation':name;
const lastSection={gym:'train',organisation:'organisation'};
let backHref = null;
let settingsReturn='#/home';
let dataHandler = null;
let leaveHandler = null;
let suspendHandler = null;
let started = false;
let previousRouteHash = null;


let gesture = null;
let skipNoteBackAnimation = false;
let gestureFinishTimer = null;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const isNoteEditor = () => current === 'notes' &&
  /^#\/notes\/(?!all(?:\/|$)|folder-)[^/]+$/i.test(location.hash) &&
  !!ui?.ctx.main.classList.contains('note-editing-host');

function clearGesture() {
  clearTimeout(gestureFinishTimer);
  gestureFinishTimer = null;
  document.body.classList.remove('gesture-dragging', 'gesture-note-back', 'gesture-menu');
  document.documentElement.style.removeProperty('--gesture-x');
  document.documentElement.style.removeProperty('--drawer-progress');
  document.documentElement.style.removeProperty('--drawer-x');
  document.documentElement.style.removeProperty('--gesture-duration');
  document.getElementById('notes-swipe-preview')?.remove();
  gesture = null;
}
function noteSwipePreview() {
  // Afficher la véritable vue Notes derrière l'éditeur pendant le geste.
  // Le contexte est isolé : aucune action, aucun écouteur de données global
  // et aucun changement de route avant que le retour soit confirmé.
  const preview = h('div', { id: 'notes-swipe-preview', 'aria-hidden': 'true' });
  const header = h('header', { class: 'topbar' },
    h('div', { class: 'bar' },
      h('button', { class: 'icon-btn', type: 'button', tabindex: '-1' }, icon('home')),
      h('div', { class: 'actions' })));
  const subtitle = h('p', { class: 'sub' });
  const heading = h('h1');
  const head = h('div', { class: 'head' }, subtitle, heading);
  const main = h('main');
  const fab = h('button', { class: 'fab', type: 'button', tabindex: '-1' }, icon('plus'));
  preview.append(header, head, main, fab);
  const previewCtx = {
    main, session,
    setHead(title, sub) {
      heading.textContent = title || '';
      subtitle.textContent = '';
      head.hidden = !title && !sub;
    },
    setActions() {},
    setFab(fn) { fab.style.display = fn ? 'flex' : 'none'; },
    onData() {},
    onLeave() {},
    onSuspend() {}
  };
  views.notes.render(previewCtx);
  document.body.append(preview);
}
function buildShell() {
  const menuBtn = h('button', {
    class: 'icon-btn', type: 'button', 'aria-label': 'Accueil',
    onclick: () => { window.appNavigate(backHref || '#/home'); },
  }, icon('home'));
  const actions = h('div', { class: 'actions' });
  const sub = h('p', { class: 'sub' });
  const title = h('h1');
  const head = h('div', { class: 'head' }, sub, title);
  const main = h('main');
  const fab = h('button', { class: 'fab', type: 'button', 'aria-label': 'Ajouter' }, icon('plus'));
  const homeBtn = h('button',{class:'icon-btn global-home-btn',type:'button','aria-label':'Réglages',onclick:()=>{settingsReturn=location.hash||'#/home';window.appNavigate('#/settings');}},icon('settings'));
  const tabs=h('nav',{class:'app-tabs','aria-label':'Navigation principale'},...[
 ['home','calendar','Aujourd’hui'],['gym','barbell','Gym'],['organisation','checklist','Organisation'],['budget','wallet','Budget']
 ].map(([id,ico,label])=>h('a',{href:'#/'+(lastSection[id]||id),'data-tab':id},icon(ico),h('span',{},label))));
  root.replaceChildren(h('header', { class: 'topbar' }, h('div', { class: 'bar' }, menuBtn, actions, homeBtn)), head, main, fab, tabs);

  const ctx = {
    main,
    session,
    get settingsReturn(){return settingsReturn;},
    setHead(t, s, opts = {}) {
      title.textContent = t || '';
      sub.textContent = ['train','notes','supp'].includes(current) ? '' : (s || '');
      head.hidden = !t && !s;
      backHref = opts.back || ({supp:'#/train',tasks:'#/organisation',notes:'#/organisation'}[current]) || null;
      menuBtn.replaceChildren(icon(backHref ? (opts.close ? 'x' : 'chevron-left') : 'home'));
      menuBtn.setAttribute('aria-label', backHref ? (opts.close ? 'Fermer les réglages' : 'Retour') : 'Accueil');
      homeBtn.hidden=current==='settings'; menuBtn.hidden=!backHref; tabs.hidden=!!backHref; root.classList.toggle('has-tabs',!backHref);
    },
    setActions(list) { actions.replaceChildren(...(list || []).filter(Boolean)); },
    setFab(fn) { fab.style.display = fn ? 'flex' : 'none'; fab.onclick = fn || null; },
    onData(fn) { dataHandler = fn; },
    onLeave(fn) { leaveHandler = fn; },
    onSuspend(fn) { suspendHandler = fn; },
  };
  ui = { ctx };
}


function disposePage(){
 const leave=leaveHandler;
 leaveHandler=null;suspendHandler=null;dataHandler=null;
 try{leave?.();}catch(e){console.warn('Nettoyage de page',e);}
 disposeSheets();
}
let pageAnimation=null;
async function renderRoute({animate=false}={}) {
  if (!ui) return;
  const token=++routeGeneration,shell=ui;
  pageAnimation?.cancel();pageAnimation=null;
  if (gestureFinishTimer || document.body.classList.contains('gesture-dragging')) clearGesture();
  disposePage();

  const [, name, param] = location.hash.split('/');
  current = (Object.hasOwn(views,name)||Object.hasOwn(loaders,name)) ? name : 'home';
  const target=current;
  root.dataset.route = current;
  root.dataset.artHero = !param && ['home','train','organisation','budget'].includes(current) ? current : '';
  const group=groupFor(current);
  for(const tab of root.querySelectorAll('[data-tab]')){const id=tab.dataset.tab;tab.href='#/'+(lastSection[id]||id);if(id===group)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');}
  ui.ctx.setHead('', '');
  ui.ctx.setActions([]);
  ui.ctx.setFab(null);
  ui.ctx.main.replaceChildren();
  root.scrollTop = 0;
  window.scrollTo(0, 0);
  try {
    if(!views[target]){
      ui.ctx.main.append(h('p',{class:'sub',style:{padding:'24px'}},'Chargement…'));
      views[target]=await loaders[target]();
      if(token!==routeGeneration||ui!==shell)return;
      ui.ctx.main.replaceChildren();
    }
    views[target].render(ui.ctx, param);
    if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof ui.ctx.main.animate==='function'){
      pageAnimation=ui.ctx.main.animate([{opacity:.75},{opacity:1}],{duration:150,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  } catch (err) {
    if(token!==routeGeneration||ui!==shell)return;
    ui.ctx.main.replaceChildren(h('p', { class: 'err' }, 'Erreur : ' + (err && err.message ? err.message : String(err))));
  }
}

window.appNavigate = (hash) => {
  if (!hash || hash === location.hash) return;
  history.replaceState(history.state, '', location.pathname + location.search + hash);
  route();
};
document.addEventListener('click', e => {
  const a=e.target.closest?.('a[href^="#/"]');
  if(!a || e.defaultPrevented || e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
  e.preventDefault();window.appNavigate(a.getAttribute('href'));
});
function route() {
  if (!ui) return;
  const nextHash = location.hash;
  const previous = previousRouteHash || '';
  const backFromNote = previous.startsWith('#/notes/') && previous !== '#/notes/all' &&
    !previous.startsWith('#/notes/folder-') &&
    (nextHash === '#/notes' || nextHash === '#/notes/');
  previousRouteHash = nextHash;
  if (skipNoteBackAnimation) {
    skipNoteBackAnimation = false;
    renderRoute();
    return;
  }
  if (!backFromNote || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    renderRoute({animate:!!previous&&previous.split('/')[1]!==nextHash.split('/')[1]});
    return;
  }
  if (typeof document.startViewTransition === 'function') {
    document.documentElement.classList.add('notes-back-transition');
    const transition = document.startViewTransition(() => renderRoute());
    transition.finished.finally(() => document.documentElement.classList.remove('notes-back-transition'));
  } else {
    renderRoute();
    ui.ctx.main.animate([
      {transform:'translateX(-24px)',opacity:.55},
      {transform:'translateX(0)',opacity:1}
    ],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
    root.querySelector('.head')?.animate([
      {transform:'translateX(-18px)',opacity:.55},
      {transform:'translateX(0)',opacity:1}
    ],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
  }
}

window.addEventListener('task-optimistic-change',()=>{if(ui&&dataHandler)dataHandler();});
db.onChange(() => {
  if (!ui) return;
  if (dataHandler) dataHandler();
});

function start(s) {
  requestPortraitOrientation();
  session = s;
  db.useUser(s.user.id);
  buildShell();
  // Une nouvelle exécution JavaScript signifie un nouveau démarrage.
  // Un simple passage en arrière-plan ne relance pas ce code.
  // replaceState évite de conserver l'ancienne page dans l'historique.
  if (location.hash !== '#/home') {
    history.replaceState(history.state, '', location.pathname + location.search + '#/home');
  }
  previousRouteHash = location.hash;
  route();
  if (!started) { window.addEventListener('hashchange', route); started = true; }
  // Afficher immédiatement l'interface depuis les données locales; synchroniser ensuite.
  window.finishLaunch?.();
  db.refresh().catch(e=>{console.warn('Synchronisation',e);});
}

function showLogin() {
  routeGeneration++;
  pageAnimation?.cancel();pageAnimation=null;
  disposePage();clearGesture();
  document.getElementById('notes-swipe-handoff')?.remove();
  ui = null;
  delete root.dataset.route;
  const email = h('input', { type: 'email', placeholder: 'Courriel', autocomplete: 'username', required: true });
  const pass = h('input', { type: 'password', placeholder: 'Mot de passe', autocomplete: 'current-password', required: true });
  const err = h('p', { class: 'err' });
  const btn = h('button', { class: 'btn primary', type: 'submit' }, 'Se connecter');
  const form = h('form', {
    class: 'login',
    onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = '';
      btn.disabled = true;
      try {
        start(await db.signIn(email.value.trim(), pass.value));
      } catch (ex) {
        const msg = (ex && ex.message) || '';
        if (!navigator.onLine) {
          err.textContent = 'Connexion impossible. Vérifie ta connexion Internet.';
        } else if (msg.includes('Email not confirmed')) {
          err.textContent = 'Courriel non confirmé dans Supabase (coche Auto Confirm User).';
        } else if (ex && ex.status === 400) {
          err.textContent = 'Courriel ou mot de passe invalide.';
        } else {
          err.textContent = msg || 'Erreur de connexion à Supabase.';
        }
        btn.disabled = false;
      }
    },
  }, h('h1', {}, 'Mon app'), h('p', { class: 'sub' }, 'Connecte-toi pour retrouver tes données.'), email, pass, btn, err);
  root.replaceChildren(form);
  window.finishLaunch?.();
}

window.addEventListener('online',()=>{if(session) db.refresh().catch(e=>{console.warn('Synchronisation',e);});});

db.sb.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') { db.clearUser(); session=null; showLogin(); } });

document.addEventListener('visibilitychange', () => {
  // Ne pas appeler onLeave ici : il détruit la barre d'outils alors que
  // l'éditeur existe toujours au retour de l'arrière-plan.
  if(document.visibilityState==='hidden'){
    clearGesture();pageAnimation?.cancel();pageAnimation=null;
    suspendHandler?.();
  }
});

(async () => {
  try {
    const s = await db.getSession();
    if (s) start(s); else showLogin();
  } catch (e) {
    window.launchFailed?.();
    root.replaceChildren(h('p', { class: 'err', style: { padding: '24px' } }, 'Erreur de démarrage : ' + (e?.message || 'connexion impossible')));
  }
})();

setInterval(()=>{if(ui&&session)tasks.checkReminders(session.user.id).catch(console.warn);},15000);
