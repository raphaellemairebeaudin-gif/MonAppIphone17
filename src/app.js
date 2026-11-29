import * as db from './core/db.js?v=228';
import { h, icon, applyTheme, disposeSheets } from './core/ui.js?v=228';
import * as home from './features/home/view.js?v=228';

const views={home};
const loaders={train:()=>import('./features/training/view.js?v=228'),notes:()=>import('./features/notes/view.js?v=228'),budget:()=>import('./features/budget/view.js?v=228'),supp:()=>import('./features/supplements/view.js?v=228'),settings:()=>import('./features/settings/view.js?v=228')};
const metadata={home:home.meta,train:{label:'Entraînement',icon:'barbell'},notes:{label:'Notes',icon:'notes'},budget:{label:'Budget',icon:'wallet'},supp:{label:'Suppléments',icon:'pill'}};
let routeGeneration=0;
const NAV = ['home', 'train', 'notes', 'budget', 'supp'];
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
let backHref = null;
let dataHandler = null;
let leaveHandler = null;
let suspendHandler = null;
let started = false;
let previousRouteHash = null;

function setMenu(open) { document.body.classList.toggle('menu-open', open); }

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
      h('button', { class: 'icon-btn', type: 'button', tabindex: '-1' }, icon('menu-2')),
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
      subtitle.textContent = sub || '';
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
document.addEventListener('touchstart', e => {
  if (!ui || e.touches.length !== 1 || gesture || gestureFinishTimer) return;
  if (current === 'settings' || document.querySelector('#app .home-dashboard')) return;
  if (document.querySelector('.sheet-wrap.open') ||
      e.target.closest('.toolbar, .budget-cards-scroll, .budget-tabs, .notes-folder-strip, .home-gallery-overlay, input[type=range]')) return;
  const t = e.touches[0];
  const menuOpen = document.body.classList.contains('menu-open');
  const note = isNoteEditor() && !menuOpen;
  // Réserver les gestes de navigation au bord gauche, comme sur iOS.
  if (!menuOpen && t.clientX > 28) return;
  // Une animation précédente ne doit jamais survivre à un nouveau geste.
  clearTimeout(gestureFinishTimer);
  gestureFinishTimer = null;
  // Le geste horizontal peut commencer n'importe où sur l'écran.
  // Les zones à défilement horizontal conservent toutefois leur geste natif.
  // Dans l'éditeur, la surface de saisie couvre presque tout l'écran :
  // elle doit donc permettre le retour par glissement horizontal.
  // Le clavier et la barre d'outils restent indépendants de ce geste.
  if (e.target.closest('.notes-icon-picker, .notes-color-picker, .notes-folder-tabs, .toolbar')) return;
  if (!note && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
  gesture = { id: t.identifier, startX: t.clientX, startY: t.clientY,
    x: t.clientX, lastX: t.clientX, lastAt: performance.now(), velocity: 0,
    mode: menuOpen ? 'close' : note ? 'note' : 'open',
    active: false, width: 0, progress: 0 };
}, { passive: true });
document.addEventListener('touchmove', e => {
  if (!gesture) return;
  const t = [...e.touches].find(t => t.identifier === gesture.id);
  if (!t) return;
  const dx = t.clientX - gesture.startX;
  const dy = t.clientY - gesture.startY;
  if (!gesture.active) {
    if (Math.abs(dy) > Math.abs(dx) || Math.abs(dx) < 9) {
      if (Math.abs(dy) > 12) gesture = null;
      return;
    }
    if (gesture.mode !== 'close' && dx < 0) { gesture = null; return; }
    if (gesture.mode === 'close' && dx > 0) { gesture = null; return; }
    gesture.active = true;
    if (gesture.mode === 'note') {
      noteSwipePreview();
      document.body.classList.add('gesture-note-back');
    } else {
      document.body.classList.add('gesture-menu');
    }
    document.body.classList.add('gesture-dragging');
    gesture.width = gesture.mode === 'note' ? window.innerWidth :
      ui.drawer.getBoundingClientRect().width;
  }
  if (e.cancelable) e.preventDefault();
  const now = performance.now();
  const elapsed = now - gesture.lastAt;
  if (elapsed > 0) {
    const instantaneous = (t.clientX - gesture.lastX) / elapsed;
    gesture.velocity = gesture.velocity * .35 + instantaneous * .65;
  }
  gesture.lastX = t.clientX;
  gesture.lastAt = now;
  const width = gesture.width || 1;
  const progress = gesture.mode === 'close' ? clamp(1 + dx / width, 0, 1) :
    clamp(dx / width, 0, 1);
  gesture.progress = progress;
  document.documentElement.style.setProperty('--drawer-progress', progress);
  document.documentElement.style.setProperty('--drawer-x', ((progress - 1) * width) + 'px');
  document.documentElement.style.setProperty('--gesture-x', (progress * width) + 'px');
}, { passive: false });
function finishGesture(cancelled = false) {
  if (!gesture) return;
  const g = gesture;
  if (!g.active) { gesture = null; return; }
  // La vitesse de la dernière portion du geste compte, sans empêcher
  // d'annuler en ramenant le doigt dans l'autre sens.
  const projected = clamp(g.progress + g.velocity * 120 / Math.max(1, g.width) *
    (g.mode === 'close' ? 1 : 1), 0, 1);
  const commit = !cancelled && (g.mode === 'close' ? projected < .5 : projected > .5);
  const target = commit ? (g.mode === 'close' ? 0 : 1) : (g.mode === 'close' ? 1 : 0);
  const remaining = Math.abs(target - g.progress);
  const duration = Math.round(clamp(remaining * 220 / Math.max(1, Math.abs(g.velocity) * .45), 90, 230));
  document.documentElement.style.setProperty('--gesture-duration', duration + 'ms');
  document.body.classList.remove('gesture-dragging');
  if (g.mode === 'note') {
    if (commit) {
      // Finir le glissement avec le doigt avant de remplacer l'éditeur.
      document.documentElement.style.setProperty('--gesture-x', window.innerWidth + 'px');
      const noteHash = location.hash;
      gestureFinishTimer = setTimeout(() => {
        if (location.hash !== noteHash || !isNoteEditor()) {
          clearGesture();
          return;
        }
        // Garder la vraie vue Notes visible pendant le remplacement de
        // l'éditeur, puis la fondre sur la page finale sans saut visuel.
        const preview = document.getElementById('notes-swipe-preview');
        if (preview) {
          preview.id = 'notes-swipe-handoff';
          preview.classList.add('notes-swipe-handoff');
        }
        clearGesture();
        skipNoteBackAnimation = true;
        location.hash = '#/notes';
        if (preview) {
          requestAnimationFrame(() => requestAnimationFrame(() => {
            preview.classList.add('notes-swipe-handoff-done');
          }));
          setTimeout(() => preview.remove(), 240);
        }
      }, duration);
    } else {
      document.documentElement.style.setProperty('--gesture-x', '0px');
      gestureFinishTimer = setTimeout(clearGesture, duration);
    }
  } else {
    const targetProgress = commit ? (g.mode === 'close' ? 0 : 1) : (g.mode === 'close' ? 1 : 0);
    document.documentElement.style.setProperty('--drawer-progress', targetProgress);
    document.documentElement.style.setProperty('--drawer-x', ((targetProgress - 1) * g.width) + 'px');
    gestureFinishTimer = setTimeout(() => {
      setMenu(commit ? g.mode === 'open' : g.mode === 'close');
      clearGesture();
    }, duration);
  }
  gesture = null;
}
document.addEventListener('touchend', e => {
  if (!gesture || ![...e.changedTouches].some(t => t.identifier === gesture.id)) return;
  finishGesture();
}, { passive: true });
document.addEventListener('touchcancel', () => finishGesture(true), { passive: true });

function buildShell() {
  const menuBtn = h('button', {
    class: 'icon-btn', type: 'button', 'aria-label': 'Ouvrir le menu',
    onclick: () => { if (backHref) location.hash = backHref; else setMenu(true); },
  }, icon('menu-2'));
  const actions = h('div', { class: 'actions' });
  const sub = h('p', { class: 'sub' });
  const title = h('h1');
  const head = h('div', { class: 'head' }, sub, title);
  const main = h('main');
  const fab = h('button', { class: 'fab', type: 'button', 'aria-label': 'Ajouter' }, icon('plus'));
  const overlay = h('div', { class: 'overlay', onclick: () => setMenu(false) });
  const drawer = h('nav', { class: 'drawer', 'aria-label': 'Menu' });
  root.replaceChildren(h('header', { class: 'topbar' }, h('div', { class: 'bar' }, menuBtn, actions)), head, main, fab, overlay, drawer);

  const ctx = {
    main,
    session,
    setHead(t, s, opts = {}) {
      title.textContent = t || '';
      sub.textContent = s || '';
      head.hidden = !t && !s;
      backHref = opts.back || null;
      menuBtn.replaceChildren(icon(backHref ? (opts.close ? 'x' : 'chevron-left') : 'menu-2'));
      menuBtn.setAttribute('aria-label', backHref ? (opts.close ? 'Fermer les réglages' : 'Retour') : 'Ouvrir le menu');
    },
    setActions(list) { actions.replaceChildren(...(list || []).filter(Boolean)); },
    setFab(fn) { fab.style.display = fn ? 'flex' : 'none'; fab.onclick = fn || null; },
    onData(fn) { dataHandler = fn; },
    onLeave(fn) { leaveHandler = fn; },
    onSuspend(fn) { suspendHandler = fn; },
  };
  ui = { ctx, drawer };
}

function drawDrawer() {
  const link = (k) => h('a', { href: '#/' + k, class: 'nav' + (k === current ? ' on' : ''), onclick: () => setMenu(false) },
    icon((views[k]?.meta||metadata[k]).icon), (views[k]?.meta||metadata[k]).label);
  ui.drawer.replaceChildren(
    ...NAV.map(link)
  );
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
    drawDrawer();
    if(animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&typeof ui.ctx.main.animate==='function'){
      pageAnimation=ui.ctx.main.animate([{opacity:.75},{opacity:1}],{duration:150,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  } catch (err) {
    if(token!==routeGeneration||ui!==shell)return;
    ui.ctx.main.replaceChildren(h('p', { class: 'err' }, 'Erreur : ' + (err && err.message ? err.message : String(err))));
  }
  setMenu(false);
}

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
  setMenu(false);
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
