import {data} from '../core/data.js';
import {dateKey,node,button} from '../core/dom.js';
import {loadGoals,goalStatus} from './goals.js';
import {materialize} from './task-store.js';
import {budgetScenarios} from './reasoning.js';
export function makeInsights(tasks,goals,budget,today){
 const out=[];
 const overdue=tasks.filter(t=>!t.completed&&t.due_date<today);
 if(overdue.length)out.push({title:'Tâches en retard',body:overdue.length+' tâche(s) enregistrée(s) en retard. Commence par '+(overdue.find(t=>t.priority==='high')||overdue[0]).title+'.'});
 const high=tasks.filter(t=>!t.completed&&t.due_date===today&&t.priority==='high');
 if(high.length)out.push({title:'Priorités du jour',body:high.length+' tâche(s) prioritaire(s) aujourd’hui.'});
 const missing=goals.filter(g=>['unavailable','partial'].includes(g.tracking_state));if(missing.length)out.push({title:'Suivi à vérifier',body:'La progression automatique de '+missing.length+' objectif(s) est incomplète ou indisponible.'});
 const late=goals.filter(g=>goalStatus(g,today).state==='late');
 if(late.length)out.push({title:'Objectif à revoir',body:late[0].title+' : échéance dépassée, ajuste la prochaine action ou la date.'});
 const x=budgetScenarios(budget);
 if(x.hasIncome&&x.balance<0)out.push({title:'Budget à vérifier',body:'Les montants déclarés indiquent un déficit après épargne. Vérifie les dépenses flexibles et le plan d’épargne.'});
 return out;
}
export async function getInsights(){
 const today=dateKey();
 const results=await Promise.allSettled([(async()=>{await materialize(today,today);return data('personal_tasks','?select=title,due_date,priority,completed&skipped=eq.false&completed=eq.false&due_date=lte.'+today+'&order=due_date.asc,id.asc&limit=100');})(),loadGoals(),data('personal_review_items','?select=domain,kind,amount_cents,importance,title&domain=eq.finance&order=id.asc&limit=500')]);
 const values=results.map(x=>x.status==='fulfilled'?x.value:[]);
 return {items:makeInsights(values[0],values[1],values[2],today),partial:results.some(x=>x.status==='rejected')||values[0].length===100||values[1].length===5000||values[2].length===500};
}
export function renderInsights(root){
 const panel=node('section','','panel life-insights'),heading=node('strong','À surveiller'),body=node('div'),refresh=button('↻','insights-refresh');refresh.setAttribute('aria-label','Actualiser les recommandations');panel.append(heading,body,refresh);root.append(panel);
 let rev=0,lastLoad=0,snapshot='';async function load(){const n=++rev;try{const x=await getInsights();if(n!==rev||!panel.isConnected)return;const next=JSON.stringify(x);lastLoad=Date.now();if(next===snapshot)return;snapshot=next;body.replaceChildren();if(!x.items.length)body.append(node('p',x.partial?'Aucune alerte détectée dans les données disponibles.':'Tout est à jour pour le moment.'));for(const item of x.items)body.append(node('strong',item.title),node('p',item.body));if(x.partial)body.append(node('small','Analyse partielle.'));}catch{if(!body.childNodes.length)body.textContent='Analyse indisponible.';}}refresh.onclick=load;load();return {resume(){if(Date.now()-lastLoad>30000)load();}};
}
