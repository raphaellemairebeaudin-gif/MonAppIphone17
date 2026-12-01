import * as db from '../../core/db.js?v=246';
import { h, toast, icon, setTheme, getTheme, THEMES } from '../../core/ui.js?v=246';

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
    const match=html.match(/src\/app\.js\?v=(\d+)/);
    if(!match)throw new Error('Version distante non reconnue');
    const version=Number(match[1]);
    if(version<263)throw new Error('Publication en cours. Réessaie dans un instant.');
    button.textContent='Redémarrage…';
    const next=new URL('./index.html',location.href);
    next.searchParams.set('_refresh',Date.now().toString());
    next.searchParams.set('v',String(version));
    next.hash='#/home';
    location.replace(next.href);
  } catch (error) {
    button.disabled = false;
    button.textContent = 'Actualiser l’application';
    toast(error.message||'Mise à jour impossible. Vérifie ta connexion et réessaie.');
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
export function render(ctx){
 const panel=h('div',{class:'settings-recovery-panel'});
 ctx.setHead(meta.label,'',{back:ctx.settingsReturn||'#/home',close:true});ctx.setFab(null);
 const status=h('span',{role:'status'});
 const draw=()=>{const n=db.pendingCount();status.textContent=n?n+' modification(s) en attente':navigator.onLine===false?'Hors ligne · aucune modification en attente':'Aucune modification locale en attente';};
 const action=(label,ico,fn)=>h('button',{type:'button',class:'dedicated-settings-action',onclick:fn},icon(ico),h('span',{},label),icon('chevron-right'));
 ctx.main.replaceChildren(h('section',{class:'dedicated-content settings-content'},
  h('div',{class:'dedicated-summary'},h('h2',{},'Synchronisation'),status,h('button',{type:'button',class:'btn',onclick:async e=>{const b=e.currentTarget;b.disabled=true;try{if(!await db.refresh())throw Error('Synchronisation indisponible.');toast('Synchronisation terminée.');}catch(error){toast(error.message||'Synchronisation impossible.');}finally{b.disabled=false;draw();}}},'Synchroniser maintenant')),
  h('div',{class:'dedicated-section-heading'},h('h2',{},'Thèmes')),h('div',{class:'theme-collection'},...THEMES.map(t=>h('button',{type:'button',class:'theme-art-card','aria-pressed':String(getTheme()===t.id),onclick:e=>{setTheme(t.id);for(const b of e.currentTarget.parentElement.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===e.currentTarget));}},h('span',{class:'theme-art-preview'},icon('flame')),h('span',{class:'theme-art-info'},h('strong',{},t.name),h('small',{},t.description),h('span',{class:'theme-active-label'},'Thème actif')),icon('circle-check')))),h('div',{class:'dedicated-section-heading'},h('h2',{},'Application')),
  h('div',{class:'dedicated-settings-group'},action('Actualiser l’application','refresh',e=>refreshApp(e.currentTarget))),
  h('div',{class:'dedicated-section-heading'},h('h2',{},'Données')),
  h('div',{class:'dedicated-settings-group'},action('Données supprimées','history',()=>showRecovery(panel))),panel,
  h('p',{class:'settings-version'},'Version 292')));
 ctx.onData(draw);draw();
}
