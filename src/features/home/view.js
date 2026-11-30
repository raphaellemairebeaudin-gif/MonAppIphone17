import {due,taskRow} from '../tasks/view.js?v=264';
import * as db from '../../core/db.js?v=246';
import {h,icon,longDate,today,num,fmtDate,toast} from '../../core/ui.js?v=246';
export const meta={label:"Aujourd’hui",icon:"calendar"};
export function render(ctx){
 ctx.setHead("Aujourd’hui",longDate());
 ctx.setActions([]);ctx.setFab(null);
 const root=h('section',{class:'today-content'});
 const row=(ico,label,detail,route)=>h('button',{class:'today-row',type:'button',onclick:()=>window.appNavigate('#/'+route)},h('span',{class:'today-icon'},icon(ico)),h('span',{class:'grow'},h('strong',{},label),h('small',{},detail)),icon('chevron-right'));
 const draw=()=>{
 const workouts=db.all('workout').filter(w=>w.data.status==='planned'||(!w.data.status&&w.data.date>today())).sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date)));
 const next=workouts[0],notes=db.all('note').sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))),low=db.all('supp').filter(s=>num(s.data.remaining)<=10);
 root.replaceChildren(h('h2',{},'Tâches'),h('div',{class:'today-list'},...due().map(taskRow),row('checklist','Mes tâches',due().length?due().length+' à faire':'Tout est à jour','tasks')),h('h2',{},'À suivre'),h('div',{class:'today-list'},row('barbell',next?(next.data.name||'Séance'):'Entraînement',next?fmtDate(next.data.date):'Aucune séance planifiée','train'),row('pill','Suppléments',low.length?low.length+' produit(s) à racheter':'Aucun stock faible','supp')),h('h2',{},'Récemment'),h('div',{class:'today-list'},row('notes',notes[0]?.data.title||'Notes',notes.length+' note(s) enregistrée(s)','notes'),row('wallet','Budget',db.all('bank_account').length+' compte(s) bancaire(s)','budget')),h('h2',{},'Actions rapides'),h('div',{class:'today-list'},row('plus','Nouvelle note','Écrire une idée','notes/new~~'),h('button',{class:'today-row',type:'button',onclick:async e=>{const b=e.currentTarget;b.disabled=true;try{const m=await import('../training/view.js?v=260');if(b.isConnected)m.quickWorkout();}catch(err){toast(err.message);}finally{b.disabled=false;}}},h('span',{class:'today-icon'},icon('plus')),h('span',{class:'grow'},h('strong',{},'Nouvel entraînement')),icon('chevron-right'))));
 };ctx.main.replaceChildren(root);ctx.onData(draw);draw();const timer=setInterval(draw,60000);ctx.onLeave(()=>clearInterval(timer));
}