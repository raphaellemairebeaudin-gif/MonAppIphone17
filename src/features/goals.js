import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
import {domains} from './review-engine.js';
export function goalStatus(g,today=dateKey()){
 const target=Number(g.target),progress=Number(g.progress);
 if(!Number.isFinite(target)||target<=0||!Number.isFinite(progress))return {percent:0,remaining:0,state:'invalid'};
 return {percent:Math.min(100,Math.round(progress/target*100)),remaining:Math.max(0,Math.round((target-progress)*100)/100),state:progress>=target?'done':g.due_date&&g.due_date<today?'late':'active'};
}
export async function loadGoals(){const rows=[];for(let offset=0;offset<5000;offset+=500){const batch=await data('personal_goals','?select=id,title,domain,unit,target,progress,due_date,next_step&order=created_at.desc,id.desc&limit=500&offset='+offset);rows.push(...batch);if(batch.length<500)break;}return rows;}
export function goalSummary(rows,today=dateKey()){
 if(!rows.length)return 'Aucun objectif mesurable enregistré. Tu peux en ajouter dans Ma vie → Objectifs.';
 return rows.slice(0,12).map(g=>{const s=goalStatus(g,today);return '• '+g.title+' : '+s.percent+' % ('+g.progress+' / '+g.target+' '+g.unit+'). '+(s.state==='done'?'Objectif atteint.':s.state==='late'?'Échéance dépassée : réévalue le plan.':'Il reste '+s.remaining+' '+g.unit+'.')+(g.next_step&&s.state!=='done'?' Prochaine action : '+g.next_step+'.':'');}).join('\n')+(rows.length>12?'\n… et '+(rows.length-12)+' autre(s).':'');
}
