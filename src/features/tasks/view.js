import * as db from '../../core/db.js?v=246';
import {h,icon,today,sheet,field,toast,fmtDate} from '../../core/ui.js?v=246';
export const meta={label:'Tâches',icon:'checklist'};
const labels={once:'Une seule fois',daily:'Chaque jour',weekly:'Chaque semaine',monthly:'Chaque mois',custom:'Tous les X jours'};
const interval=d=>Math.max(1,Math.min(36500,Math.floor(Number(d.intervalDays)||1)));
const repeatLabel=d=>d.repeat==='custom'?(interval(d)===1?'Chaque jour':'Tous les '+interval(d)+' jours'):labels[d.repeat];
const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function nextDate(d){const date=new Date(d.date+'T12:00:00');if(d.repeat==='monthly'){const n=d.anchorDay||date.getDate();date.setDate(1);date.setMonth(date.getMonth()+1);date.setDate(Math.min(n,new Date(date.getFullYear(),date.getMonth()+1,0).getDate()));}else date.setDate(date.getDate()+(d.repeat==='custom'?interval(d):d.repeat==='weekly'?7:1));return iso(date);}
const sorted=a=>a.sort((a,b)=>(a.data.date+(a.data.time||'')).localeCompare(b.data.date+(b.data.time||'')));
export const due=()=>sorted(db.all('task').filter(t=>!t.data.done&&t.data.date===today()));
export const todayTasks=()=>sorted(visibleTasks().flatMap(t=>t.data.date===today()?[t]:t.data.lastDone===today()?[{...t,data:{...t.data,date:today(),done:true},occurrence:true}]:[]));
export async function complete(t){const f=db.get(t.id);if(!f||f.data.done||f.data.date!==t.data.date)return;const d=f.data;if(!d.repeat||d.repeat==='once')await db.update(t.id,{...d,done:true});else{let next=nextDate(d);while(next<=today())next=nextDate({...d,date:next});await db.update(t.id,{...d,date:next,lastDone:today(),lastDoneDate:d.date});}}
const pendingChanges=new Map();
const notify=()=>window.dispatchEvent(new Event('task-optimistic-change'));
const visibleTasks=()=>db.all('task').map(t=>{const p=pendingChanges.get(t.id);return p&&p.uid===t.user_id?{...t,data:p.desired}:t;});
async function drainTask(id,p){
 try{
  while(pendingChanges.get(id)===p){
   const f=db.get(id);if(!f||f.user_id!==p.uid)break;
   const desired=p.desired;
   await db.update(id,desired);
   if(p.desired===desired)break;
  }
 }catch(err){toast(err.message);}
 finally{if(pendingChanges.get(id)===p){pendingChanges.delete(id);notify();}}
}
function toggleTask(t){
 const f=db.get(t.id);if(!f)return;
 let p=pendingChanges.get(t.id);
 if(p&&p.uid!==f.user_id)p=null;
 const d=p?.desired||f.data;
 let desired;
 if(t.occurrence){
  if(d.lastDone!==t.data.date||d.done||d.date<=t.data.date)return;
  desired={...d,date:d.lastDoneDate||t.data.date,lastDone:null,lastDoneDate:null,done:false};
 }else if(t.data.done){
  if(!d.done||d.date!==t.data.date)return;
  desired={...d,done:false};
 }else{
  if(d.done||d.date!==t.data.date)return;
  if(!d.repeat||d.repeat==='once')desired={...d,done:true};
  else{let next=nextDate(d);while(next<=today())next=nextDate({...d,date:next});desired={...d,date:next,lastDone:today(),lastDoneDate:d.date};}
 }
 if(p){p.desired=desired;notify();}
 else{p={uid:f.user_id,desired};pendingChanges.set(t.id,p);notify();void drainTask(t.id,p);}
}
export function taskRow(t,{compact=false}={}){const d=t.data;return h('div',{class:'task-row'+(d.done?' task-completed':'')},h('button',{class:'task-check',type:'button','aria-label':(d.done?'Décocher : ':'Terminer ')+d.title,'aria-pressed':String(!!d.done),onclick:()=>toggleTask(t)},icon(d.done?'circle-check':'circle')),h(compact||t.occurrence?'div':'button',{class:'task-info',type:'button',onclick:compact||t.occurrence?null:()=>edit(t)},h('strong',{},d.title),h('small',{},[compact?null:fmtDate(d.date),d.time,compact?null:repeatLabel(d)].filter(Boolean).join(' · '))),compact||t.occurrence?null:icon('chevron-right'));}
export function edit(t=null){sheet(t?'Modifier la tâche':'Nouvelle tâche',close=>{const d=t?.data||{};const title=h('input',{value:d.title||'',placeholder:'Ex. Faire la litière'}),date=h('input',{type:'date',value:d.date||today()}),time=h('input',{type:'time',value:d.time||'18:00'}),repeat=h('select',{},...Object.entries(labels).map(([v,l])=>h('option',{value:v,selected:(d.repeat||'once')===v},l))),remind=h('input',{type:'checkbox',checked:d.remind!==false});const days=h('input',{type:'number',min:1,max:36500,step:1,inputmode:'numeric',value:interval(d)});const custom=field('Nombre de jours entre chaque répétition',days);custom.hidden=repeat.value!=='custom';repeat.addEventListener('change',()=>{custom.hidden=repeat.value!=='custom';});let busy=false;return h('div',{},field('Tâche',title),field('Date',date),field('Heure',time),field('Répétition',repeat),custom,h('label',{class:'task-reminder'},remind,'Rappel (application ouverte)'),h('button',{class:'btn primary',onclick:async()=>{if(busy)return;if(!title.value.trim()||!date.value){toast('Entre un nom et une date.');return;}if(repeat.value==='custom'&&(!Number.isInteger(Number(days.value))||Number(days.value)<1||Number(days.value)>36500)){toast('Choisis un nombre entier de jours entre 1 et 36500.');return;}busy=true;try{const data={...d,title:title.value.trim(),date:date.value,time:time.value,repeat:repeat.value,intervalDays:repeat.value==='custom'?Number(days.value):null,anchorDay:Number(date.value.slice(-2)),remind:remind.checked,done:false};if(t)await db.update(t.id,data);else await db.add('task',data);close();}catch(e){toast(e.message);}finally{busy=false;}}},'Enregistrer'),t?h('button',{class:'btn danger',onclick:async()=>{if(busy||!confirm('Supprimer cette tâche ?'))return;busy=true;try{await db.remove(t.id);close();}catch(e){toast(e.message);}finally{busy=false;}}},'Supprimer'):null);});}
export function render(ctx){ctx.setHead('Tâches','');ctx.setFab(()=>edit());const root=h('section',{class:'today-content'});ctx.main.replaceChildren(root);const draw=()=>{const all=visibleTasks();const groups=[['Aujourd’hui',todayTasks()],['À venir',sorted(all.filter(t=>!t.data.done&&t.data.date>today()))],['En retard',sorted(all.filter(t=>!t.data.done&&t.data.date<today()))],['Terminées',all.filter(t=>t.data.done&&t.data.date!==today())]];root.replaceChildren(h('button',{class:'btn',onclick:enableReminders},'Activer les notifications'),...groups.flatMap(([label,rows])=>[h('h2',{},label),h('div',{class:'today-list'},...(rows.length?rows.map(taskRow):[h('p',{class:'task-empty'},'Aucune tâche')]))]));};ctx.onData(draw);draw();const timer=setInterval(draw,60000);ctx.onLeave(()=>clearInterval(timer));}
async function enableReminders(){if(!('Notification'in window)){toast('Notifications non disponibles.');return;}try{const p=await Notification.requestPermission();toast(p==='granted'?'Rappels activés lorsque l’application est ouverte.':'Autorisation non accordée.');}catch(e){toast(e.message);}}
let checking=false;
export async function checkReminders(uid){if(checking||!uid||document.hidden)return;checking=true;try{for(const t of due()){const d=t.data;if(!d.remind||!d.time||new Date(d.date+'T'+d.time)>new Date())continue;const key='task-reminded:'+uid+':'+t.id+':'+d.date+':'+d.time;if(localStorage.getItem(key))continue;let shown=false;if('Notification'in window&&Notification.permission==='granted'){try{const reg=await navigator.serviceWorker.getRegistration();if(reg){await reg.showNotification('Rappel de tâche',{body:d.title,tag:key,data:{route:'#/tasks'}});shown=true;}}catch{}}if(!shown)toast('Rappel : '+d.title);localStorage.setItem(key,'1');}}finally{checking=false;}}
