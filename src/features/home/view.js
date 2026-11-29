import * as db from '../../core/db.js?v=229';
import { h, icon, toast, errMsg, sheet, field, haptic } from '../../core/ui.js?v=229';


export const meta = { label: 'Accueil', icon: 'home' };

import { widgets } from './widgets.js?v=229';
import { computeLayout } from './layout.js?v=229';
import { widgetFace } from './widget-face.js?v=229';
import { createWidgetDrag } from './drag.js?v=229';
import { createWidgetGallery } from './gallery.js?v=229';

export function render(ctx) {
  const selected = () => {const ids=db.getProfile().data.homeWidgets;return Array.isArray(ids)?[...new Set(ids)].filter(id=>widgets.some(w=>w.id===id)):[];};
  let saving=false, editing=false, pendingLayout=null, actionBusy=false, leaving=false;
  async function toggleWidget(id,width){
    if(saving)return;
    const ids=selected(),exists=ids.includes(id);
    if(width&&exists){await resizeWidget(id,width);return;}
    saving=true;
    try{
      const next=exists?ids.filter(v=>v!==id):[...ids,id];
      const positions=layout(next);
      if(width&&!exists){
        const occupied=new Set();
        for(const [key,p] of Object.entries(positions))if(key!==id)for(let i=0;i<p.width;i++)occupied.add(p.row*4+p.col+i);
        let row=0,col=0;
        while(col+width>4||Array.from({length:width},(_,i)=>occupied.has(row*4+col+i)).some(Boolean)){if(++col>=4){col=0;row++;}}
        positions[id]={row,col,width};
      }
      await db.saveProfile({homeWidgets:next,homeWidgetLayout:positions,homeGridVersion:4});haptic('success');
    }catch(e){toast(errMsg(e));}finally{saving=false;if(root.isConnected)draw();}
  }
  ctx.setHead('', '');
  const menu = h('div', { class: 'home-glass-menu', hidden: true, id: 'home-options', role: 'group', 'aria-label': 'Options de l’accueil' },
    h('button',{class:'home-glass-option',type:'button',onclick:()=>setEditing(true)},h('span',{},'Modifier l’accueil'),icon('edit')),
    h('div',{class:'home-menu-divider','aria-hidden':'true'}),
    h('button', { class: 'home-glass-option', type: 'button', onclick: () => { closeMenu(); location.hash = '#/settings'; } }, h('span',{},'Réglages'),icon('settings')));
  const trigger = h('button', { class: 'icon-btn home-glass-trigger', type: 'button', 'aria-label': 'Plus d’options', 'aria-expanded': 'false', 'aria-controls': 'home-options', onclick: () => {
    if (!menu.hidden) closeMenu();
    else { menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); }
  } }, h('span', { class: 'home-glass-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
  const done=h('button',{type:'button',class:'home-edit-done',hidden:true,onclick:()=>setEditing(false)},'Terminé');
  const quickAdd=h('button',{type:'button',class:'home-edit-add',hidden:true,'aria-label':'Ajouter un widget',onclick:e=>gallery.open(e.currentTarget)},icon('plus'));
  const options = h('div', { class: 'home-glass-anchor' }, trigger, menu, done);
  function setEditing(value){
    if(saving)return;
    drag.cancel();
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
    const profile=db.getProfile().data;
    return computeLayout(ids,widgets,pendingLayout||profile.homeWidgetLayout||{},pendingLayout?4:profile.homeGridVersion||2,override);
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
  function resizeWidget(id,width){
    const p=layout()[id];if(!p||![1,2,4].includes(width)||p.width===width)return;
    return saveLayout(selected(),layout(selected(),{[id]:{...p,width,col:Math.min(4-width,p.col)}}));
  }
  function chooseSize(id){
    const w=widgets.find(w=>w.id===id),p=layout()[id];
    sheet('Dimension du widget',close=>h('div',{class:'home-size-picker'},...[1,2,4].map((width,i)=>h('button',{type:'button',class:'home-size-option','aria-pressed':String(p.width===width),onclick:()=>{close();resizeWidget(id,width);}},h('span',{},['Petit · 1 case','Moyen · 2 cases','Grand · 4 cases'][i]),h('div',{class:'home-size-preview',style:{width:(width*25)+'%'}},h('div',{class:'home-widget-face'+(width===1?' home-widget-small-face':'')},...widgetFace(w,w.read(),width)))))));
  }
  const quickActions={
    'budget-summary':['Nouvelle transaction',()=>import('../budget/view.js?v=229').then(m=>m.openAddMenu)],
    'budget-accounts':['Nouvelle transaction',()=>import('../budget/view.js?v=229').then(m=>m.openAddMenu)],
    'train-summary':['Nouvel entraînement',()=>import('../training/view.js?v=229').then(m=>m.quickWorkout)],
    'train-week':['Nouvel entraînement',()=>import('../training/view.js?v=229').then(m=>m.quickWorkout)],
    'notes-summary':['Nouvelle note',()=>Promise.resolve(()=>{location.hash='#/notes/new~~';})],
    'notes-count':['Nouvelle note',()=>Promise.resolve(()=>{location.hash='#/notes/new~~';})],
    'supp-summary':['Nouveau supplément',()=>import('../supplements/view.js?v=229').then(m=>m.quickSupplement)],
    'supp-stock':['Nouveau supplément',()=>import('../supplements/view.js?v=229').then(m=>m.quickSupplement)]
  };
  async function runQuickAction(action,button){
    if(actionBusy||editing||leaving)return;
    actionBusy=true;button.disabled=true;
    try{const open=await action[1]();if(!leaving&&!editing&&root.isConnected&&location.hash==='#/home')open();}
    catch(e){if(!leaving)toast(errMsg(e));}
    finally{actionBusy=false;button.disabled=false;}
  }
  function widgetSlot(id,p,values){
    const w=widgets.find(v=>v.id===id);
    const face=editing||!w.route?h('div',{class:'home-widget-face home-widget-live'+(p.width===1?' home-widget-small-face':''),'aria-label':w.title},...widgetFace(w,values,p.width)):h('button',{type:'button',class:'home-widget-face home-widget-live'+(p.width===1?' home-widget-small-face':''),'aria-label':w.title,onclick:()=>{location.hash='#/'+w.route;}},...widgetFace(w,values,p.width));
    const slot=h('div',{class:'home-icon-slot home-positioned'+(p.width===4?' home-widget-wide':p.width===1?' home-widget-small':' home-widget-compact'),'data-widget-id':id,style:{gridColumn:(p.col+1)+' / span '+p.width,gridRow:String(p.row+1)}},face);
    const action=quickActions[id];
    if(!editing&&action&&p.width>=2){
      slot.classList.add('home-has-quick-action');
      slot.append(h('button',{type:'button',class:'home-widget-quick-action','aria-label':action[0],onclick:e=>runQuickAction(action,e.currentTarget)},icon('plus'),h('span',{},action[0])));
    }
    if(editing){
      slot.append(h('button',{type:'button',class:'home-edit-remove','aria-label':'Retirer '+w.title,onclick:()=>toggleWidget(id)},icon('minus')),
        h('button',{type:'button',class:'home-edit-resize','aria-label':'Dimension de '+w.title,onclick:()=>chooseSize(id)},icon('arrows-maximize')));
      slot.addEventListener('pointerdown',e=>drag.beginDrag(e,id,slot));
    }
    return slot;
  }
  function closeMenu() { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); }
  const outside = e => { if (!options.contains(e.target)) closeMenu(); };
  const escape = e => { if (e.key === 'Escape') { if(gallery.isOpen()) gallery.close(); else if(editing)setEditing(false); else closeMenu(); } };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', escape);
  ctx.onSuspend(()=>drag.cancel());
  ctx.onLeave(() => { leaving=true; drag.cancel(); app.removeEventListener('touchmove',stopEmptyScroll); gallery.close(); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); });
  ctx.setActions([options]);
  ctx.setFab(null);
  const root = h('section', { class: 'home-dashboard' });
  const grid = h('div', {class:'home-icon-grid'}, ...Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1})));
  let gridSignature=null, nameSignature=null;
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
    const ids=selected(),positions=layout(ids);
    const values=ids.map(id=>widgets.find(w=>w.id===id).read());
    const signature=JSON.stringify([editing,ids,positions,values]);
    if(signature!==gridSignature){
      gridSignature=signature;
      drag.cancel();
      grid.classList.toggle('has-widgets',ids.length>0);
      grid.replaceChildren(...(ids.length?ids.map((id,i)=>widgetSlot(id,positions[id],values[i])):Array.from({length:24},(_,i)=>h('div',{class:'home-icon-slot','data-slot':i+1}))));
    }
    gallery.refresh();
    const nameKey=JSON.stringify([firstName,lastName]);
    if(nameKey!==nameSignature){
      nameSignature=nameKey;
      const line=h('div',{class:'home-profile-line'},h('div',{class:'home-profile-copy'},h('button',{type:'button',class:'home-name-button','aria-label':'Modifier mon nom',onclick:()=>{if(!editing)editName();}},h('span',{class:'home-name'},'Bonjour, '+firstName))));
      if(root.firstChild&&root.firstChild!==grid)root.firstChild.replaceWith(line);else root.prepend(line);
    }
    if(grid.parentNode!==root)root.append(grid);
  };
  const app = document.getElementById('app');
  const gallery = createWidgetGallery({selected,toggleWidget,getTrigger:()=>trigger,getLayout:()=>layout()});
  const drag = createWidgetDrag({grid,app,layout,selected,saveLayout,canDrag:()=>editing&&!saving,onFinish:()=>{if(!leaving&&root.isConnected)draw();}});
  const stopEmptyScroll = e => {
    if (!grid.querySelector('.home-icon-slot > *') && !e.target.closest('.sheet-wrap,.home-gallery-overlay') && e.cancelable) e.preventDefault();
  };
  app.addEventListener('touchmove',stopEmptyScroll,{passive:false});

  ctx.main.replaceChildren(root,quickAdd);
  ctx.onData(()=>{if(!drag.active())draw();});
  draw();
}
