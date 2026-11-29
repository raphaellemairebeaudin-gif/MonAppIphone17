import * as db from '../../core/db.js';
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

async function showRecovery(panel){
 panel.replaceChildren(h('p',{},'Chargement…'));
 try{
 const entries=await db.listRecovery();
 panel.replaceChildren(h('p',{},entries.length?'100 dernières suppressions au maximum.':'Aucune donnée supprimée à récupérer.'));
 for(const entry of entries){
 if(entry.kind==='profile')continue;
 const button=h('button',{type:'button',class:'btn',onclick:async()=>{
 if(!confirm('Restaurer cette donnée sans remplacer les données existantes ?'))return;
 button.disabled=true;
 try{await db.restoreEntry(entry.archive_id);button.textContent='Restaurée';toast('Donnée restaurée.');}
 catch(e){button.disabled=false;toast(e.message||'Restauration impossible.');}
 }},'Restaurer');
 panel.append(h('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'12px',marginTop:'12px'}},h('span',{},entry.kind+' · '+new Date(entry.deleted_at).toLocaleString('fr-CA')),button));
 }
 }catch(e){panel.replaceChildren(h('p',{},e.message||'Connexion nécessaire.'));}
}
export function render(ctx) {
 const panel=h('div',{style:{width:'100%',marginTop:'16px'}});
  ctx.setHead(meta.label, '', { back: '#/home', close: true });
  ctx.setFab(null);
  ctx.main.replaceChildren(h('section', { class: 'settings-empty' },
    h('p',{style:{position:'fixed',bottom:'calc(env(safe-area-inset-bottom, 0px) + 18px)',left:'0',right:'0',textAlign:'center',fontSize:'12px',opacity:'.6'}},'Version 213'),
    h('button',{type:'button',class:'btn',style:{marginTop:'24px'},onclick:e=>refreshApp(e.currentTarget)},'Actualiser l’application'),h('button',{type:'button',class:'btn',style:{marginTop:'12px'},onclick:()=>showRecovery(panel)},'Données supprimées'),panel));
}
