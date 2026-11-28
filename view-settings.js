import { h, seg, group, getTheme, setTheme, toast, getGlassColor, setGlassColor } from './ui.js';

export const meta = { label: 'Réglages', icon: 'settings' };

async function clearLocal() {
  if (!navigator.onLine) {
    toast('Connexion Internet requise pour vider et recharger le cache.');
    return;
  }
  if (!confirm('Vider le cache de l’app et la recharger ? Tes données en ligne ne sont pas touchées.')) return;
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('cache:')).forEach((k) => localStorage.removeItem(k));
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    location.replace(location.pathname);
  } catch (e) {
    toast('Impossible de vider le cache.');
  }
}

export function render(ctx) {
  ctx.setHead(meta.label, 'Apparence', { back: '#/home' });
  const picker = h('input',{type:'color',value:getGlassColor(),'aria-label':'Couleur personnalisée du verre',oninput:e=>setGlassColor(e.target.value)});
  const colors = [['#ffffff','Blanc'],['#87bfff','Bleu'],['#ff9fc8','Rose'],['#b7a0ff','Violet'],['#202020','Noir']];
  const swatches = h('div',{class:'glass-swatches'},...colors.map(([c,label])=>h('button',{type:'button',class:'glass-swatch','aria-label':label,style:{'--swatch':c},onclick:()=>{picker.value=c;setGlassColor(c);}},label)));
  ctx.main.append(
    h('h3', { class: 'sec' }, 'Thème'),
    seg([['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']], getTheme(), setTheme),
    h('p', { class: 'hint' }, 'Auto suit le réglage de ton iPhone. Ton choix est conservé.'),
    h('h3',{class:'sec'},'Liquid Glass'),
    h('div',{class:'glass-settings-preview'},'Aperçu du verre'),
    swatches,
    h('label',{class:'glass-color-picker'},'Couleur personnalisée',picker),
    h('p',{class:'hint'},'La teinte est appliquée aux éléments en verre de l’accueil.'),
    group([
      { label: 'Vider le cache de l’app', onclick: clearLocal },
    ]),
    h('p', { class: 'hint' }, 'Version 1.0')
  );
}
