import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
import {loadActivity,activitySummary} from './activity.js';
export const trackingLabels={manual:'Suivi manuel',activity_sessions:'Toutes les séances enregistrées',activity_minutes:'Toutes les minutes d’activité',activity_days:'Jours avec activité enregistrée',completed_tasks:'Toutes les tâches cochées'};
export function trackingOptions(domain,unit){
 const u=unit.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(domain==='health'){
  if(/^(seances?|entrainements?)$/.test(u))return ['manual','activity_sessions'];
  if(/^(minutes?|min)$/.test(u))return ['manual','activity_minutes'];
  if(/^jours?$/.test(u))return ['manual','activity_days'];
 }
 if(domain==='tasks'&&/^taches?$/.test(u))return ['manual','completed_tasks'];
 return ['manual'];
}
export function trackingValue(mode,rows){
 if(mode==='completed_tasks')return rows.filter(r=>r.completed&&!r.skipped).length;
 const summary=activitySummary(rows);
 if(mode==='activity_sessions')return summary.sessions;
 if(mode==='activity_minutes')return summary.minutes;
 if(mode==='activity_days')return summary.days;
 throw Error('Suivi inconnu');
}
async function completedTasks(start,end){
 const rows=[];for(let offset=0;offset<5000;offset+=500){const batch=await data('personal_tasks','?select=id,completed,skipped&completed=eq.true&skipped=eq.false&due_date=gte.'+start+'&due_date=lte.'+end+'&order=due_date.asc,id.asc&limit=500&offset='+offset);rows.push(...batch);if(batch.length<500)return {rows,partial:false};}return {rows,partial:true};
}
export async function trackedGoal(g,today=dateKey(),cache=new Map()){
 if(!g.tracking_mode||g.tracking_mode==='manual')return {...g,tracking_state:'manual'};
 if(!trackingOptions(g.domain,g.unit).includes(g.tracking_mode)||!g.tracking_start)return {...g,progress:null,tracking_state:'unavailable'};
 const end=g.due_date&&g.due_date<today?g.due_date:today;
 if(g.tracking_start>end)return {...g,progress:0,tracking_state:'automatic'};
 const kind=g.tracking_mode==='completed_tasks'?'tasks':'activity',key=kind+'|'+g.tracking_start+'|'+end;
 try{
  if(!cache.has(key))cache.set(key,kind==='tasks'?completedTasks(g.tracking_start,end):loadActivity(g.tracking_start,end));
  const x=await cache.get(key);
  return {...g,progress:trackingValue(g.tracking_mode,x.rows),tracking_state:x.partial?'partial':'automatic'};
 }catch{return {...g,progress:null,tracking_state:'unavailable'};}
}
