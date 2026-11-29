import { h, toast } from '../../core/ui.js';

export const meta = { label: 'Réglages', icon: 'settings' };

async function refreshApp(button) {
  button.disabled = true;
  button.textContent = 'Recherche de mise à jour…';
  try {
    const url = new URL('./index.html', location.href);
    url.searchParams.set('_refresh', Date.now().toString());
    const response = await fetch(url, {cache:'no-store'});
    if (!response.ok) throw new Error('Version distante indisponible');
    const html = await response.text();
    if (!html.includes('src/app.js?v=')) throw new Error('Version distante non reconnue');
    button.textContent = 'Nettoyage du cache…';
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration(location.href);
      if (registration) await registration.unregister();
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith('mon-app-')).map(key => caches.delete(key)));
    }
    button.textContent = 'Redémarrage…';
    const next = new URL(location.href);
    next.searchParams.set('_refresh', Date.now().toString());
    location.replace(next.href);
  } catch (error) {
    button.disabled = false;
    button.textContent = 'Actualiser l’application';
    toast('Mise à jour impossible. Vérifie ta connexion et réessaie.');
  }
}

export function render(ctx) {
  ctx.setHead(meta.label, '', { back: '#/home', close: true });
  ctx.setFab(null);
  ctx.main.replaceChildren(h('section', { class: 'settings-empty' },
    h('p',{style:{position:'fixed',bottom:'calc(env(safe-area-inset-bottom, 0px) + 18px)',left:'0',right:'0',textAlign:'center',fontSize:'12px',opacity:'.6'}},'Version 211'),
    h('button',{type:'button',class:'btn',style:{marginTop:'24px'},onclick:e=>refreshApp(e.currentTarget)},'Actualiser l’application')));
}
