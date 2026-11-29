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
  let saving=false;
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
        h('div',{class:'home-widget-catalog'})));
    gallery.addEventListener('click',e=>{if(e.target===gallery)closeGallery();});
    const panel = gallery.querySelector('.home-gallery-panel');
    let touch = null, offset = 0, height = 0, frame = 0, wheelTimer, momentum = 0;
    const stopMomentum=()=>{if(momentum)cancelAnimationFrame(momentum);momentum=0;};
    let min=0,max=0,viewport=0,paintedHeight=-1,paintedOffset=-1,pendingDelta=0;
    const measure=()=>{viewport=gallery.clientHeight;max=viewport-(parseFloat(getComputedStyle(gallery.querySelector('.home-gallery-safe-probe')).height)||12);min=Math.min(max,viewport*.58);};
    const minHeight=()=>min;
    const maxHeight=()=>max;
    const paint = () => {
      frame=0;
      if(!gallery||!panel.isConnected)return;
      if(height!==paintedHeight){panel.style.height=height+'px';paintedHeight=height;}
      if(offset!==paintedOffset){panel.style.transform='translate3d(0,'+offset+'px,0)';paintedOffset=offset;}
    };
    const schedule = () => {if(!frame)frame=requestAnimationFrame(()=>{frame=0;const delta=pendingDelta;pendingDelta=0;if(delta)move(delta);paint();});};
    const enqueue=delta=>{pendingDelta+=delta;schedule();};
    const move = delta => {
      if(!gallery)return;
      if(delta>0){
        const undo=Math.min(offset,delta);offset-=undo;delta-=undo;
        const grow=Math.min(Math.max(0,maxHeight()-height),delta);
        height+=grow;delta-=grow;
        if(delta>0){paint();panel.scrollTop+=delta;}
      }else{
        let down=-delta;
        const consumed=Math.min(Math.max(0,panel.scrollTop),down);
        panel.scrollTop-=consumed;down-=consumed;
        const shrink=Math.min(Math.max(0,height-minHeight()),down);
        height-=shrink;offset+=down-shrink;
      }
    };
    const settle = (velocity=0,cancelled=false) => {
      if(!gallery||!panel.isConnected)return;
      if(frame){cancelAnimationFrame(frame);frame=0;}
      if(pendingDelta){const d=pendingDelta;pendingDelta=0;move(d);}
      paint();
      const min=minHeight(),max=maxHeight();
      if(!cancelled&&(offset>Math.min(140,viewport*.18)||(offset>35&&velocity<-.55))){closeGallery();return;}
      const projected=height+velocity*140;
      height=projected>(min+max)/2?max:min;
      if(panel.scrollTop>1)height=max;
      offset=0;
      panel.style.transition=matchMedia('(prefers-reduced-motion: reduce)').matches?'none':'height .28s cubic-bezier(.22,1,.36,1), transform .28s cubic-bezier(.22,1,.36,1)';
      paint();
    };
    const coast = velocity => {
      stopMomentum();
      let speed=Math.max(-3.5,Math.min(3.5,velocity)),last=performance.now();
      const tick=now=>{
        momentum=0;
        if(!gallery||!panel.isConnected||touch)return;
        const dt=Math.min(32,now-last);last=now;
        const before=panel.scrollTop;
        // Inertie du contenu uniquement : la feuille se stabilise à ses deux hauteurs.
        panel.scrollTop+=speed*dt;
        speed*=Math.exp(-dt/325);
        if(Math.abs(speed)>.025&&Math.abs(panel.scrollTop-before)>.01)momentum=requestAnimationFrame(tick);
      };
      if(Math.abs(speed)>.08)momentum=requestAnimationFrame(tick);
    };
    panel.addEventListener('touchstart',e=>{
      if(e.touches.length!==1)return;
      stopMomentum();
      clearTimeout(wheelTimer);wheelTimer=null;
      measure();
      height=panel.getBoundingClientRect().height;
      const matrix=getComputedStyle(panel).transform;
      offset=matrix==='none'?0:Math.max(0,new DOMMatrixReadOnly(matrix).m42);
      panel.style.transition='none';paint();
      const t=e.touches[0];
      touch={id:t.identifier,x:t.clientX,y:t.clientY,lastY:t.clientY,at:performance.now(),velocity:0,active:false};
    },{passive:true});
    panel.addEventListener('touchmove',e=>{
      if(!touch||!gallery)return;
      const t=Array.from(e.touches).find(t=>t.identifier===touch.id);if(!t)return;
      if(!touch.active){
        if(Math.abs(t.clientX-touch.x)>Math.abs(t.clientY-touch.y)&&Math.abs(t.clientX-touch.x)>7){touch=null;return;}
        if(Math.abs(t.clientY-touch.y)<5)return;
        touch.active=true;
      }
      if(e.cancelable)e.preventDefault();
      const now=performance.now(),delta=touch.lastY-t.clientY;
      touch.velocity=.30*touch.velocity+.70*delta/Math.max(1,now-touch.at);
      touch.lastY=t.clientY;touch.at=now;
      enqueue(delta);
    },{passive:false});
    const finish=e=>{
      if(!touch)return;
      const g=touch;touch=null;
      if(g.active){
        const cancelled=e.type==='touchcancel';
        const velocity=cancelled||performance.now()-g.at>85?0:g.velocity;
        const expanded=height>=maxHeight()-1&&offset===0;
        settle(velocity,cancelled);
        if(!cancelled&&expanded&&height>=maxHeight()-1&&(velocity>0||panel.scrollTop>0))coast(velocity);
      }
    };
    panel.addEventListener('touchend',finish,{passive:true});
    panel.addEventListener('touchcancel',finish,{passive:true});
    panel.addEventListener('wheel',e=>{
      if(!gallery)return;
      stopMomentum();
      e.preventDefault();
      if(!wheelTimer){measure();height=panel.getBoundingClientRect().height;panel.style.transition='none';}
      enqueue(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?panel.clientHeight:1));
      clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheelTimer=null;settle();},120);
    },{passive:false});
    document.body.append(gallery);
    measure();height=min;
    refreshGallery();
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
    grid.replaceChildren(...(ids.length?ids.map(id=>{const w=widgets.find(v=>v.id===id);return h('div',{class:'home-icon-slot'+(w.wide?' home-widget-wide':'')},w.route?h('button',{type:'button',class:'home-widget-face home-widget-live',onclick:()=>{location.hash='#/'+w.route;}},...widgetFace(w)):h('div',{class:'home-widget-face home-widget-live'},...widgetFace(w)));}):Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1}))));
    refreshGallery();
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
