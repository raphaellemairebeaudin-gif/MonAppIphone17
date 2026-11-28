import * as db from './db.js';
import { h, toast, errMsg, sheet, field } from './ui.js';


export const meta = { label: 'Accueil', icon: 'home' };

export function render(ctx) {
  ctx.setHead('', '');
  let gallery = null;
  function closeGallery() {
    if (!gallery) return;
    gallery.remove();
    gallery = null;
    trigger.focus();
  }
  function openGallery() {
    if (gallery) return;
    const close = h('button',{type:'button',class:'home-gallery-close','aria-label':'Fermer',onclick:closeGallery},'×');
    gallery = h('div',{class:'home-gallery-overlay',role:'dialog','aria-modal':'true','aria-label':'Ajouter une information'},
      h('div',{class:'home-gallery-safe-probe','aria-hidden':'true'}),
      h('div',{class:'home-gallery-panel'},
        h('div',{class:'home-gallery-handle','aria-hidden':'true'}),
        h('header',{class:'home-gallery-head'},h('h2',{},'Ajouter une information'),close),
        h('p',{class:'home-gallery-empty'},'Les informations à ajouter à ton accueil apparaîtront ici.')));
    gallery.addEventListener('click',e=>{if(e.target===gallery)closeGallery();});
    const panel = gallery.querySelector('.home-gallery-panel');
    let lastY = null;
    const maxHeight = () => gallery.clientHeight - (parseFloat(getComputedStyle(gallery.querySelector('.home-gallery-safe-probe')).height)||12);
    const grow = delta => {
      const current = panel.getBoundingClientRect().height;
      const next = Math.min(maxHeight(), current + Math.max(0,delta));
      panel.style.height = next + 'px';
      return Math.max(0,delta - (next-current));
    };
    panel.addEventListener('touchstart',e=>{lastY=e.touches[0].clientY;},{passive:true});
    panel.addEventListener('touchmove',e=>{
      if(lastY===null)return;
      const y=e.touches[0].clientY, delta=lastY-y;
      lastY=y;
      if(delta>0 && panel.getBoundingClientRect().height < maxHeight()-1){
        if(e.cancelable)e.preventDefault();
        const rest=grow(delta);
        if(rest>0)panel.scrollTop+=rest;
      }
    },{passive:false});
    panel.addEventListener('touchend',()=>{lastY=null;},{passive:true});
    panel.addEventListener('touchcancel',()=>{lastY=null;},{passive:true});
    panel.addEventListener('wheel',e=>{
      if(e.deltaY>0 && panel.getBoundingClientRect().height<maxHeight()-1){
        e.preventDefault();panel.scrollTop+=grow(e.deltaY);
      }
    },{passive:false});
    document.body.append(gallery);
    close.focus();
  }
  const menu = h('div', { class: 'home-glass-menu', hidden: true },
    h('button',{class:'home-glass-option',type:'button',onclick:()=>{closeMenu();openGallery();}},'Ajouter une information'),
    h('button', { class: 'home-glass-option', type: 'button', onclick: () => { closeMenu(); location.hash = '#/settings'; } }, 'Réglages'));
  const trigger = h('button', { class: 'icon-btn home-glass-trigger', type: 'button', 'aria-label': 'Plus d’options', 'aria-expanded': 'false', onclick: () => {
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
