import * as db from './db.js';
import { h, icon, toast, errMsg, sheet, field } from './ui.js';


export const meta = { label: 'Accueil', icon: 'home' };

export function render(ctx) {
  ctx.setHead('', '');
  let gallery = null;
  function closeGallery() {
    if (!gallery) return;
    const closing = gallery;
    gallery = null;
    closing.classList.add('closing');
    setTimeout(()=>closing.remove(),260);
    trigger.focus({preventScroll:true});
  }
  function openGallery() {
    if (gallery) return;
    const close = h('button',{type:'button',class:'home-gallery-close','aria-label':'Fermer la galerie',onclick:closeGallery},icon('x'));
    gallery = h('div',{class:'home-gallery-overlay',role:'dialog','aria-modal':'true','aria-label':'Ajouter une information'},
      h('div',{class:'home-gallery-safe-probe','aria-hidden':'true'}),
      h('div',{class:'home-gallery-panel'},
        h('div',{class:'home-gallery-handle','aria-hidden':'true'}),
        h('header',{class:'home-gallery-head'},h('h2',{},'Ajouter une information'),close),
        h('p',{class:'home-gallery-description'},'Personnalise ton écran d’accueil.'),
        h('div',{class:'home-gallery-empty'},h('span',{class:'home-gallery-empty-icon'},icon('layout-grid')),h('h3',{},'Aucune information disponible'),h('p',{},'Les informations que tu pourras ajouter apparaîtront ici.'))));
    gallery.addEventListener('click',e=>{if(e.target===gallery)closeGallery();});
    const panel = gallery.querySelector('.home-gallery-panel');
    let lastY = null;
    let moved = false;
    let offset = 0;
    const maxHeight = () => gallery.clientHeight - (parseFloat(getComputedStyle(gallery.querySelector('.home-gallery-safe-probe')).height)||12);
    const move = delta => {
      if(!gallery)return;
      const current=panel.getBoundingClientRect().height;
      if(delta>0){
        const undo=Math.min(offset,delta);offset-=undo;delta-=undo;
        const next=Math.min(maxHeight(),current+delta);
        panel.style.height=next+'px';
        panel.scrollTop+=Math.max(0,delta-(next-current));
      }else{
        let down=-delta;
        const consumed=Math.min(panel.scrollTop,down);
        panel.scrollTop-=consumed;down-=consumed;
        const min=gallery.clientHeight*.58;
        const shrink=Math.min(Math.max(0,current-min),down);
        panel.style.height=(current-shrink)+'px';
        offset+=down-shrink;
      }
      panel.style.transform='translateY('+offset+'px)';

    };
    panel.addEventListener('touchstart',e=>{lastY=e.touches[0].clientY;moved=false;},{passive:true});
    panel.addEventListener('touchmove',e=>{
      if(lastY===null||!gallery)return;
      const y=e.touches[0].clientY,delta=lastY-y;
      if(!moved&&Math.abs(delta)<4)return;
      moved=true;lastY=y;
      if(e.cancelable)e.preventDefault();
      move(delta);
    },{passive:false});
    const finish=(e)=>{lastY=null;if(gallery&&e.type==='touchend'&&offset>Math.min(140,gallery.clientHeight*.18)){closeGallery();return;}if(gallery&&offset){offset=0;panel.style.transition='transform .2s ease-out';panel.style.transform='translateY(0)';setTimeout(()=>panel.style.transition='',210);}};
    panel.addEventListener('touchend',finish,{passive:true});
    panel.addEventListener('touchcancel',finish,{passive:true});
    panel.addEventListener('wheel',e=>{e.preventDefault();move(e.deltaY);},{passive:false});
    document.body.append(gallery);
    close.focus();
  }
  const menu = h('div', { class: 'home-glass-menu', hidden: true, id: 'home-options', role: 'group', 'aria-label': 'Options de l’accueil' },
    h('button',{class:'home-glass-option',type:'button',onclick:()=>{closeMenu();openGallery();}},h('span',{},'Ajouter une information'),icon('plus')),
    h('div',{class:'home-menu-divider','aria-hidden':'true'}),
    h('button', { class: 'home-glass-option', type: 'button', onclick: () => { closeMenu(); location.hash = '#/settings'; } }, h('span',{},'Réglages'),icon('settings')));
  const trigger = h('button', { class: 'icon-btn home-glass-trigger', type: 'button', 'aria-label': 'Plus d’options', 'aria-expanded': 'false', 'aria-controls': 'home-options', onclick: () => {
    if (!menu.hidden) closeMenu();
    else { menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); }
  } }, h('span', { class: 'home-glass-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
  const options = h('div', { class: 'home-glass-anchor' }, trigger, menu);
  function closeMenu() { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); }
  const outside = e => { if (!options.contains(e.target)) closeMenu(); };
  const escape = e => { if (e.key === 'Escape') { if(gallery) closeGallery(); else closeMenu(); } };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', escape);
  ctx.onLeave(() => { app.removeEventListener('touchmove',stopEmptyScroll); closeGallery(); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); });
  ctx.setActions([options]);
  ctx.setFab(null);
  const root = h('section', { class: 'home-dashboard' });
  const grid = h('div', {class:'home-icon-grid','aria-hidden':'true'}, ...Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1})));
  const draw = () => {
    const profile = db.getProfile().data;
    const parts = String(profile.name || '').trim().split(/\s+/).filter(Boolean);
    const firstName = profile.firstName || parts[0] || (ctx.session.user.email || '').split('@')[0] || 'Moi';
    const lastName = profile.lastName || parts.slice(1).join(' ');
    const editName = () => sheet('Modifier mon nom', close => {
      const first = h('input', { value: firstName, placeholder: 'Prénom', autocomplete: 'given-name' });
      const last = h('input', { value: lastName, placeholder: 'Nom de famille', autocomplete: 'family-name' });
      return h('div', {}, field('Prénom', first), field('Nom de famille', last),
        h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', type: 'button',
          onclick: async () => {
            try {
              const given = first.value.trim();
              const family = last.value.trim();
              if (!given) { toast('Entre ton prénom.'); return; }
              await db.saveProfile({ firstName: given, lastName: family, name: [given, family].filter(Boolean).join(' ') });
              close();
            } catch (error) { toast(errMsg(error)); }
          }
        }, 'Enregistrer')));
    });
    root.replaceChildren(h('div',{class:'home-profile-line'},h('div',{class:'home-profile-copy'},h('button',{type:'button',class:'home-name-button','aria-label':'Modifier mon nom',onclick:editName},h('span',{class:'home-name'},'Bonjour, '+firstName)))), grid);
  };
  const app = document.getElementById('app');
  const stopEmptyScroll = e => {
    if (!grid.querySelector('.home-icon-slot > *') && !e.target.closest('.sheet-wrap') && e.cancelable) e.preventDefault();
  };
  app.addEventListener('touchmove',stopEmptyScroll,{passive:false});

  ctx.main.replaceChildren(root);
  ctx.onData(draw);
  draw();
}
