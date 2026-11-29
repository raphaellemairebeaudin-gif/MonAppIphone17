import { h } from './ui.js';

export const meta = { label: 'Réglages', icon: 'settings' };

export function render(ctx) {
  ctx.setHead(meta.label, '', { back: '#/home', close: true });
  ctx.setFab(null);
  ctx.main.replaceChildren(h('section', { class: 'settings-empty' }, h('p',{style:{position:'fixed',bottom:'calc(env(safe-area-inset-bottom, 0px) + 18px)',left:'0',right:'0',textAlign:'center',fontSize:'12px',opacity:'.6'}},'Version 196'),h('button',{type:'button',class:'btn',style:{marginTop:'24px'},onclick:async e=>{const b=e.currentTarget;b.disabled=true;try{const reg=await navigator.serviceWorker?.getRegistration();await reg?.update();}catch(_){}location.reload();}},'Actualiser l’application')));
}
