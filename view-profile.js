import * as db from './db.js';
import { h, icon, toast, errMsg, sheet, field, today, fmtDate, num, haptic } from './ui.js';


export const meta = { label: 'Accueil', icon: 'home' };

const completed = () => db.all('workout').filter(w => w.data.date && w.data.date <= today() && (w.data.status === 'completed' || !w.data.status)).sort((a,b)=>b.data.date.localeCompare(a.data.date));
const upcoming = () => db.all('workout').filter(w=>w.data.date >= today() && (w.data.status==='planned' || (!w.data.status && w.data.date>today()))).sort((a,b)=>a.data.date.localeCompare(b.data.date));
const recentNotes = () => db.all('note').sort((a,b)=>(b.updated_at||'').localeCompare(a.updated_at||''));
const lowSupp = () => db.all('supp').filter(s=>num(s.data.remaining)<=num(s.data.low));
const weekStart = () => { const d=new Date(); d.setDate(d.getDate()-(d.getDay()+6)%7); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const weekly = () => completed().filter(w=>w.data.date>=weekStart());
const workoutName = w => w ? (w.data.name||'Séance')+' · '+fmtDate(w.data.date) : 'Aucune';
const widgets = [
 {id:'train-summary',group:'Entraînement',title:'Bilan entraînement',icon:'barbell',route:'train',wide:true,read:()=>[[String(weekly().length),'Séances cette semaine'],['Prochaine',workoutName(upcoming()[0])],['Dernière',workoutName(completed()[0])]]},
 {id:'train-volume',group:'Entraînement',title:'Activité de la semaine',icon:'activity',route:'train',wide:true,read:()=>{const ws=weekly();return [[String(ws.length),'Séances'],[String(ws.reduce((n,w)=>n+(w.data.exercises||[]).length,0)),'Exercices réalisés'],[String(completed().length),'Séances au total']];}},
 {id:'notes-summary',group:'Notes',title:'Aperçu des notes',icon:'notes',route:'notes',wide:true,read:()=>[[String(recentNotes().length),'Notes'],[String(db.all('note_folder').length),'Dossiers'],['Dernière note',recentNotes()[0]?.data.title||'Aucune']]},
 {id:'notes-list',group:'Notes',title:'Notes récentes',icon:'note',route:'notes',wide:true,read:()=>{const ns=recentNotes().slice(0,3);return ns.length?ns.map(n=>[n.data.title||'Sans titre',n.updated_at?fmtDate(n.updated_at.slice(0,10)):'']):[['Aucune note','Tes notes apparaîtront ici']];}},
 {id:'supp-summary',group:'Suppléments',title:'Bilan des suppléments',icon:'pill',route:'supp',wide:true,read:()=>[[String(db.all('supp').length),'Produits suivis'],[String(lowSupp().length),'À racheter'],[String(db.all('supp').filter(s=>s.data.rating==='like').length),'Produits aimés']]},
 {id:'supp-list',group:'Suppléments',title:'Stocks à surveiller',icon:'shopping-cart',route:'supp',wide:true,read:()=>{const ss=lowSupp().sort((a,b)=>num(a.data.remaining)-num(b.data.remaining));return ss.length?ss.slice(0,3).map(s=>[s.data.name||'Produit',num(s.data.remaining)+' '+(s.data.unit||'unités')+' restantes']):[['Aucun stock faible','Inventaire à jour']];}},
 {id:'budget-summary',group:'Budget',title:'Aperçu financier',icon:'wallet',route:'budget',wide:true,read:()=>[[String(db.all('bank_account').length),'Comptes bancaires'],[String(db.all('investment_account').length),'Placements'],[String(db.all('bank_event').filter(e=>String(e.data.date||'').startsWith(today().slice(0,7))).length),'Opérations ce mois-ci']]},
 {id:'daily-summary',group:'Vue d’ensemble',title:'Mon tableau de bord',icon:'layout-grid',wide:true,read:()=>[[String(weekly().length),'Séances cette semaine'],[String(recentNotes().length),'Notes'],[String(lowSupp().length),'Suppléments à racheter'],[String(db.all('bank_account').length),'Comptes bancaires']]},

 {id:'train-week',group:'Entraînement',title:'Séances cette semaine',icon:'barbell',route:'train',read:()=>[String(completed().filter(w=>w.data.date>=weekStart()).length),'Séances terminées']},
 {id:'train-next',group:'Entraînement',title:'Prochaine séance',icon:'calendar',route:'train',read:()=>{const w=upcoming()[0];return w?[w.data.name||'Séance',fmtDate(w.data.date)]:['Aucune','Séance planifiée'];}},
 {id:'train-last',group:'Entraînement',title:'Dernière séance',icon:'history',route:'train',read:()=>{const w=completed()[0];return w?[w.data.name||'Séance',fmtDate(w.data.date)]:['Aucune','Séance terminée'];}},
 {id:'notes-recent',group:'Notes',title:'Dernière note',icon:'note',route:'notes',read:()=>{const n=recentNotes()[0];return n?[n.data.title||'Sans titre','Dernière modification'] : ['Aucune','Note enregistrée'];}},
 {id:'notes-count',group:'Notes',title:'Mes notes',icon:'notes',route:'notes',read:()=>[String(db.all('note').length),'Notes enregistrées']},
 {id:'supp-stock',group:'Suppléments',title:'Inventaire',icon:'pill',route:'supp',read:()=>[String(db.all('supp').length),'Produits suivis']},
 {id:'supp-low',group:'Suppléments',title:'À racheter',icon:'shopping-cart',route:'supp',read:()=>[String(lowSupp().length),lowSupp().length?'Produits en stock faible':'Aucun stock faible']},
 {id:'budget-accounts',group:'Budget',title:'Mes comptes',icon:'wallet',route:'budget',read:()=>[String(db.all('bank_account').length),'Comptes bancaires']},
 {id:'budget-invest',group:'Budget',title:'Placements',icon:'chart-line',route:'budget',read:()=>[String(db.all('investment_account').length),'Comptes de placement']}
];
export function render(ctx) {
  const selected = () => {const ids=db.getProfile().data.homeWidgets;return Array.isArray(ids)?[...new Set(ids)].filter(id=>widgets.some(w=>w.id===id)):[];};
  let saving=false, editing=false;
  async function toggleWidget(id){
    if(saving)return;
    saving=true;
    try{const ids=selected();await db.saveProfile({homeWidgets:ids.includes(id)?ids.filter(v=>v!==id):[...ids,id]});haptic('success');refreshGallery();}
    catch(e){toast(errMsg(e));}finally{saving=false;}
  }
  function widgetFace(w){
    if(w.wide)return [h('div',{class:'home-widget-label'},icon(w.icon),h('span',{},w.title)),h('div',{class:'home-widget-metrics'},...w.read().map(([value,detail])=>h('div',{class:'home-widget-metric'},h('strong',{},value),h('span',{},detail))))];
    const [value,detail]=w.read();
    return [h('div',{class:'home-widget-label'},icon(w.icon),h('span',{},w.title)),h('strong',{class:'home-widget-value'},value),h('span',{class:'home-widget-detail'},detail)];
  }
  function refreshGallery(){
    const list=gallery?.querySelector('.home-widget-catalog');if(!list)return;
    const ids=selected();
    list.replaceChildren(...[...new Set(widgets.map(w=>w.group))].map(group=>h('section',{class:'home-widget-group'},h('h3',{},group),h('div',{class:'home-widget-choices'},...widgets.filter(w=>w.group===group).map(w=>h('button',{type:'button',class:'home-widget-choice'+(w.wide?' home-widget-wide':''),'aria-pressed':String(ids.includes(w.id)),onclick:()=>toggleWidget(w.id)},h('div',{class:'home-widget-face'},...widgetFace(w)),h('span',{class:'home-widget-add'},icon(ids.includes(w.id)?'check':'plus'),ids.includes(w.id)?'Ajouté':'Ajouter')))))));
  }
  ctx.setHead('', '');
  let gallery = null, galleryOpener = null;
  function closeGallery() {
    if (!gallery) return;
    const closing = gallery;
    gallery = null;
    closing.classList.add('closing');
    setTimeout(()=>closing.remove(),260);
    (galleryOpener?.isConnected?galleryOpener:trigger).focus({preventScroll:true});
  }
  function openGallery(opener) {
    if (gallery) return;
    galleryOpener=opener||trigger;
    const close = h('button',{type:'button',class:'home-gallery-close','aria-label':'Fermer la galerie',onclick:closeGallery},icon('x'));
    gallery = h('div',{class:'home-gallery-overlay',role:'dialog','aria-modal':'true','aria-label':'Ajouter un widget'},
      h('div',{class:'home-gallery-safe-probe','aria-hidden':'true'}),
      h('div',{class:'home-gallery-panel'},
        h('div',{class:'home-gallery-handle','aria-hidden':'true'}),
        h('header',{class:'home-gallery-head'},h('h2',{},'Ajouter un widget'),close),
        h('p',{class:'home-gallery-description'},'Personnalise ton écran d’accueil.'),
        h('div',{class:'home-widget-catalog'})));
    gallery.addEventListener('click',e=>{if(e.target===gallery)closeGallery();});
    const panel = gallery.querySelector('.home-gallery-panel');
    // Un seul scroller natif : le premier déplacement révèle la feuille,
    // puis le même geste défile dans le catalogue, avec inertie WebKit.
    document.body.append(gallery);
    gallery.scrollTop=0;
    refreshGallery();
    close.focus({preventScroll:true});
  }
  const menu = h('div', { class: 'home-glass-menu', hidden: true, id: 'home-options', role: 'group', 'aria-label': 'Options de l’accueil' },
    h('button',{class:'home-glass-option',type:'button',onclick:()=>setEditing(true)},h('span',{},'Modifier l’accueil'),icon('edit')),
    h('div',{class:'home-menu-divider','aria-hidden':'true'}),
    h('button', { class: 'home-glass-option', type: 'button', onclick: () => { closeMenu(); location.hash = '#/settings'; } }, h('span',{},'Réglages'),icon('settings')));
  const trigger = h('button', { class: 'icon-btn home-glass-trigger', type: 'button', 'aria-label': 'Plus d’options', 'aria-expanded': 'false', 'aria-controls': 'home-options', onclick: () => {
    if (!menu.hidden) closeMenu();
    else { menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); }
  } }, h('span', { class: 'home-glass-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
  const done=h('button',{type:'button',class:'home-edit-done',hidden:true,onclick:()=>setEditing(false)},'Terminé');
  const quickAdd=h('button',{type:'button',class:'home-edit-add',hidden:true,'aria-label':'Ajouter un widget',onclick:e=>openGallery(e.currentTarget)},icon('plus'));
  const options = h('div', { class: 'home-glass-anchor' }, trigger, menu, done);
  function setEditing(value){
    if(saving)return;
    closeMenu();
    editing=value;
    trigger.hidden=value;
    done.hidden=!value;
    quickAdd.hidden=!value;
    root.classList.toggle('is-editing',value);
    draw();
    (value?done:trigger).focus({preventScroll:true});
  }
  async function moveWidget(id,delta){
    if(saving)return;
    const ids=selected(), from=ids.indexOf(id), to=from+delta;
    if(from<0||to<0||to>=ids.length)return;
    saving=true;
    try{[ids[from],ids[to]]=[ids[to],ids[from]];await db.saveProfile({homeWidgets:ids});}
    catch(e){toast(errMsg(e));}finally{saving=false;}
  }
  function widgetSlot(id,index,ids){
    const w=widgets.find(v=>v.id===id);
    const face=editing||!w.route?h('div',{class:'home-widget-face home-widget-live'},...widgetFace(w)):h('button',{type:'button',class:'home-widget-face home-widget-live',onclick:()=>{location.hash='#/'+w.route;}},...widgetFace(w));
    const controls=editing?h('div',{class:'home-edit-controls'},
      h('button',{type:'button','aria-label':'Retirer '+w.title,onclick:()=>toggleWidget(id)},icon('minus')),
      h('button',{type:'button','aria-label':'Déplacer avant',disabled:index===0,onclick:()=>moveWidget(id,-1)},icon('arrow-up')),
      h('button',{type:'button','aria-label':'Déplacer après',disabled:index===ids.length-1,onclick:()=>moveWidget(id,1)},icon('arrow-down'))):null;
    return h('div',{class:'home-icon-slot'+(w.wide?' home-widget-wide':'')},face,controls);
  }
  function closeMenu() { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); }
  const outside = e => { if (!options.contains(e.target)) closeMenu(); };
  const escape = e => { if (e.key === 'Escape') { if(gallery) closeGallery(); else if(editing)setEditing(false); else closeMenu(); } };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', escape);
  ctx.onLeave(() => { app.removeEventListener('touchmove',stopEmptyScroll); closeGallery(); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); });
  ctx.setActions([options]);
  ctx.setFab(null);
  const root = h('section', { class: 'home-dashboard' });
  const grid = h('div', {class:'home-icon-grid'}, ...Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1})));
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
    const ids=selected();
    grid.classList.toggle('has-widgets',ids.length>0);
    grid.replaceChildren(...(ids.length?ids.map((id,index)=>widgetSlot(id,index,ids)):Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1}))));
    refreshGallery();
    root.replaceChildren(h('div',{class:'home-profile-line'},h('div',{class:'home-profile-copy'},h('button',{type:'button',class:'home-name-button','aria-label':'Modifier mon nom',onclick:()=>{if(!editing)editName();}},h('span',{class:'home-name'},'Bonjour, '+firstName)))), grid);
  };
  const app = document.getElementById('app');
  const stopEmptyScroll = e => {
    if (!grid.querySelector('.home-icon-slot > *') && !e.target.closest('.sheet-wrap') && e.cancelable) e.preventDefault();
  };
  app.addEventListener('touchmove',stopEmptyScroll,{passive:false});

  ctx.main.replaceChildren(root,quickAdd);
  ctx.onData(draw);
  draw();
}
