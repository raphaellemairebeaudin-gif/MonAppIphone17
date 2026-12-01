import {todayTasks,taskRow} from '../tasks/view.js?v=273';
import * as db from '../../core/db.js?v=246';
import {h,icon,longDate,today,num,fmtDate} from '../../core/ui.js?v=246';
export const meta={label:"Aujourd’hui",icon:"calendar"};
export function render(ctx){
 ctx.setHead("Aujourd’hui",longDate());
 ctx.setActions([]);ctx.setFab(null);
 const root=h('section',{class:'today-content'});
 const row=(ico,label,detail,route)=>h('button',{class:'today-row '+(ico==='barbell'?'today-training':ico==='pill'?'today-supplement':''),type:'button',onclick:typeof route==='function'?route:()=>window.appNavigate('#/'+route)},h('span',{class:'today-icon'},icon(ico)),h('span',{class:'grow'},h('strong',{},label),h('small',{},detail)),icon('chevron-right'));
 const draw=()=>{
 const workouts=db.all('workout').filter(w=>(w.data.status==='planned'&&w.data.date===today())).sort((a,b)=>String(a.data.date).localeCompare(String(b.data.date)));
 const next=workouts[0],notes=db.all('note').sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))),low=db.all('supp').filter(s=>num(s.data.remaining)<=10);
 root.replaceChildren(h('div',{class:'today-list'},h('div',{class:'today-row today-task-group'},h('span',{class:'today-icon'},icon('checklist')),h('div',{class:'grow today-task-body'},h('div',{class:'today-task-title'},h('strong',{},'Mes tâches ('+todayTasks().length+')'),h('a',{href:'#/tasks'},'Tout voir',icon('chevron-right'))),todayTasks().length?h('div',{class:'today-task-items'},...todayTasks().map(t=>taskRow(t,{compact:true}))):h('span',{class:'today-task-empty'},'Tout est à jour'))),row('barbell','Entraînement du jour',next?(next.data.name||'Démarrer la séance du jour'):'Démarrer une séance',next?'train/live-'+next.id:'train/live'),row('pill','Suppléments',low.length?low.length+' produit(s) à racheter':'Aucun stock faible','supp')),h('div',{class:'ascension-home-end','aria-hidden':'true'}));
 };ctx.main.replaceChildren(root);ctx.onData(draw);draw();const timer=setInterval(draw,60000);ctx.onLeave(()=>clearInterval(timer));
}