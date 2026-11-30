import {todayTasks,taskRow} from '../tasks/view.js?v=270';
import * as db from '../../core/db.js?v=246';
import {h,icon,longDate,today,num,fmtDate} from '../../core/ui.js?v=246';
export const meta={label:"Aujourd’hui",icon:"calendar"};
export function render(ctx){
 ctx.setHead("Aujourd’hui",longDate());
 ctx.setActions([]);ctx.setFab(null);
 const root=h('section',{class:'today-content'});
 const row=(ico,label,detail,route)=>h('button',{class:'today-row',type:'button',onclick:typeof route==='function'?route:()=>window.appNavigate('#/'+route)},h('span',{class:'today-icon'},icon(ico)),h('span',{class:'grow'},h('strong',{},label),h('small',{},detail)),icon('chevron-right'));
 const draw=()=>{
 const workouts=db.all('workout').filter(w=>(w.data.status==='planned'&&w.data.date===today())).sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date)));
 const next=workouts[0],notes=db.all('note').sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))),low=db.all('supp').filter(s=>num(s.data.remaining)<=10);
 root.replaceChildren(h('h2',{},'À suivre'),h('div',{class:'today-list'},h('div',{class:'today-row today-task-group'},h('span',{class:'today-icon'},icon('checklist')),h('div',{class:'grow today-task-body'},h('button',{class:'today-task-title',type:'button',onclick:()=>window.appNavigate('#/tasks')},h('strong',{},'Mes tâches'),icon('chevron-right')),todayTasks().length?h('div',{class:'today-task-items'},...todayTasks().map(t=>taskRow(t,{compact:true}))):h('button',{class:'today-task-empty',type:'button',onclick:()=>window.appNavigate('#/tasks')},'Tout est à jour'))),row('barbell',next?(next.data.name||'Séance'):'Entraînement',next?'Démarrer la séance du jour':'Démarrer une séance',next?'train/live-'+next.id:'train/live'),row('pill','Suppléments',low.length?low.length+' produit(s) à racheter':'Aucun stock faible','supp')),h('h2',{},'Récemment'),h('div',{class:'today-list'},row('notes',notes[0]?.data.title||'Notes',notes.length+' note(s) enregistrée(s)','notes'),row('wallet','Budget',db.all('bank_account').length+' compte(s) bancaire(s)','budget')));
 };ctx.main.replaceChildren(root);ctx.onData(draw);draw();const timer=setInterval(draw,60000);ctx.onLeave(()=>clearInterval(timer));
}