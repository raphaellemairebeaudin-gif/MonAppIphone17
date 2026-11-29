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
  let saving=false, editing=false, pendingLayout=null;
  async function toggleWidget(id){
    if(saving)return;
    saving=true;
    try{const ids=selected();const next=ids.includes(id)?ids.filter(v=>v!==id):[...ids,id];await db.saveProfile({homeWidgets:next,homeWidgetLayout:layout(next),homeGridVersion:4});haptic('success');refreshGallery();}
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
    cancelDrag?.();
    closeMenu();
    editing=value;
    trigger.hidden=value;
    done.hidden=!value;
    quickAdd.hidden=!value;
    root.classList.toggle('is-editing',value);
    draw();
    (value?done:trigger).focus({preventScroll:true});
  }
  // Positions en cellules, indépendantes de la largeur de l'écran.
  function layout(ids=selected(), override={}){
    const stored=pendingLayout||db.getProfile().data.homeWidgetLayout||{}, result={}, occupied=new Set();
    const fits=(row,col,width)=>col>=0&&col+width<=4&&row>=0&&Array.from({length:width},(_,i)=>!occupied.has(row*4+col+i)).every(Boolean);
    const place=(id,p)=>{
      const w=widgets.find(v=>v.id===id), width=p?.width===2||p?.width===4?p.width:(w.wide?4:2);
      let row=Number.isInteger(p?.row)?Math.max(0,Math.min(100,p.row)):0, col=Number.isInteger(p?.col)?p.col:0;
      if(!fits(row,col,width)){row=0;col=0;while(!fits(row,col,width)){if(++col>=4){col=0;row++;}}}
      result[id]={row,col,width};for(let i=0;i<width;i++)occupied.add(row*4+col+i);
    };
    // Le widget déplacé a priorité; les autres conservent leur place si possible.
    for(const id of Object.keys(override))if(ids.includes(id))place(id,override[id]);
    for(const id of ids)if(!result[id]&&stored[id]){const p=stored[id];place(id,(pendingLayout||db.getProfile().data.homeGridVersion===4)?p:{...p,col:p.col*2,width:p.width*2});}
    for(const id of ids)if(!result[id])place(id,null);
    return result;
  }
  async function saveLayout(ids,positions){
    if(saving)return;
    saving=true;
    pendingLayout=positions;
    draw();
    try{
      const ordered=[...ids].sort((a,b)=>positions[a].row-positions[b].row||positions[a].col-positions[b].col);
      await db.saveProfile({homeWidgets:ordered,homeWidgetLayout:positions,homeGridVersion:4});
    }catch(e){toast('Position non enregistrée. '+errMsg(e));}finally{pendingLayout=null;saving=false;if(root.isConnected)draw();}
  }
  function resizeWidget(id){
    const p=layout()[id],width=p.width===2?4:2;
    saveLayout(selected(),layout(selected(),{[id]:{...p,width,col:width===4?0:Math.min(2,p.col)}}));
  }
  let cancelDrag=null;
  function beginDrag(e,id,slot){
    if(!editing||saving||cancelDrag||e.button!==0||e.target.closest('button'))return;
    const pointer=e.pointerId, startX=e.clientX,startY=e.clientY, initial=slot.getBoundingClientRect(), positions=layout(), p=positions[id];
    const gap=12, cell=(grid.clientWidth-3*gap)/4, rowStep=172;
    let moved=false, target=p, ghost=null, marker=null;
    slot.setPointerCapture(pointer);
    const locate=ev=>{
      const rect=grid.getBoundingClientRect();
      const x=ev.clientX-(startX-initial.left)-rect.left, y=ev.clientY-(startY-initial.top)-rect.top;
      return {width:p.width,col:Math.max(0,Math.min(4-p.width,Math.round(x/(cell+gap)))),row:Math.max(0,Math.min(100,Math.round(y/rowStep)))};
    };
    const move=ev=>{
      if(ev.pointerId!==pointer)return;
      if(!moved&&Math.hypot(ev.clientX-startX,ev.clientY-startY)<7)return;
      if(!moved){
        moved=true;ghost=slot.querySelector('.home-widget-face').cloneNode(true);
        ghost.classList.add('home-drag-ghost');Object.assign(ghost.style,{width:initial.width+'px',height:initial.height+'px',left:initial.left+'px',top:initial.top+'px'});
        document.body.append(ghost);slot.classList.add('home-drag-source');
        marker=h('div',{class:'home-drop-marker','aria-hidden':'true'});grid.append(marker);
      }
      if(ev.clientY>innerHeight-100)app.scrollTop+=14;
      else if(ev.clientY<120)app.scrollTop-=14;
      target=locate(ev);
      ghost.style.transform='translate3d('+(ev.clientX-startX)+'px,'+(ev.clientY-startY)+'px,0)';
      marker.style.gridColumn=(target.col+1)+' / span '+target.width;
      marker.style.gridRow=String(target.row+1);
    };
    const cleanup=()=>{
      slot.removeEventListener('pointermove',move);slot.removeEventListener('pointerup',end);slot.removeEventListener('pointercancel',cancel);slot.removeEventListener('lostpointercapture',cancel);
      if(slot.hasPointerCapture(pointer))slot.releasePointerCapture(pointer);
      ghost?.remove();marker?.remove();slot.classList.remove('home-drag-source');cancelDrag=null;
    };
    const end=ev=>{if(ev.pointerId!==pointer)return;const next=moved?layout(selected(),{[id]:locate(ev)}):null;cleanup();if(next)saveLayout(selected(),next);};
    const cancel=()=>cleanup();
    cancelDrag=cancel;
    slot.addEventListener('pointermove',move);slot.addEventListener('pointerup',end);slot.addEventListener('pointercancel',cancel);slot.addEventListener('lostpointercapture',cancel);
  }
  function widgetSlot(id,p){
    const w=widgets.find(v=>v.id===id);
    const face=editing||!w.route?h('div',{class:'home-widget-face home-widget-live'},...widgetFace(w)):h('button',{type:'button',class:'home-widget-face home-widget-live',onclick:()=>{location.hash='#/'+w.route;}},...widgetFace(w));
    const slot=h('div',{class:'home-icon-slot home-positioned'+(p.width===4?' home-widget-wide':' home-widget-compact'),style:{gridColumn:(p.col+1)+' / span '+p.width,gridRow:String(p.row+1)}},face);
    if(editing){
      slot.append(h('button',{type:'button',class:'home-edit-remove','aria-label':'Retirer '+w.title,onclick:()=>toggleWidget(id)},icon('minus')),
        h('button',{type:'button',class:'home-edit-resize','aria-label':p.width===2?'Agrandir '+w.title:'Rétrécir '+w.title,onclick:()=>resizeWidget(id)},icon(p.width===2?'arrows-maximize':'arrows-minimize')));
      slot.addEventListener('pointerdown',e=>beginDrag(e,id,slot));
    }
    return slot;
  }
  function closeMenu() { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); }
  const outside = e => { if (!options.contains(e.target)) closeMenu(); };
  const escape = e => { if (e.key === 'Escape') { if(gallery) closeGallery(); else if(editing)setEditing(false); else closeMenu(); } };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', escape);
  ctx.onLeave(() => { cancelDrag?.(); app.removeEventListener('touchmove',stopEmptyScroll); closeGallery(); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); });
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
    cancelDrag?.();
    const ids=selected(), positions=layout(ids);
    grid.classList.toggle('has-widgets',ids.length>0);
    grid.replaceChildren(...(ids.length?ids.map(id=>widgetSlot(id,positions[id])):Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1}))));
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
