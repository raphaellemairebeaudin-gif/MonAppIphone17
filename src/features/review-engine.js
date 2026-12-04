import {materialize} from './task-store.js';
import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
export const domains={finance:'Finances',health:'Santé et entraînement',goals:'Objectifs',tasks:'Productivité',notes:'Notes',mail:'Courriels',interests:'Centres d’intérêt',daily:'Vie quotidienne'};
export const levels={essential:'Essentiel à préserver',important:'Important pour moi',flexible:'Modifiable ou réductible',unknown:'À examiner'};
export const sources={finance:{title:'Faire un budget — Canada.ca',url:'https://www.canada.ca/fr/agence-consommation-matiere-financiere/services/faire-budget.html'},health:{title:'Activité physique — Canada.ca',url:'https://www.canada.ca/fr/sante-publique/services/etre-actif/votre-sante-activite-physique.html'}};
const queries={finance:'conseils budget épargne dépenses essentielles Canada',health:'habitudes santé activité physique recommandations Canada',goals:'méthode objectifs mesurables plan action',tasks:'organisation priorisation gestion du temps',notes:'méthodes organisation notes personnelles',mail:'organisation courriels productivité',interests:'organiser loisirs et habitudes',daily:'organisation routines quotidiennes'};
export function publicSearch(topic){return Object.hasOwn(queries,topic)?'https://www.google.com/search?q='+encodeURIComponent(queries[topic]):null;}
const money=c=>new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD'}).format(c/100);
const title=x=>x.title.slice(0,150);
export function analyzeItems(rows,domain){
 const own=rows.filter(x=>x.domain===domain),priorities=own.filter(x=>x.kind==='priority'),lines=[];
 if(domain==='finance'){
  const budget=own.filter(x=>x.kind!=='priority');
  const income=budget.filter(x=>x.kind==='income').reduce((s,x)=>s+x.amount_cents,0);
  const expenses=budget.filter(x=>x.kind==='expense'),spend=expenses.reduce((s,x)=>s+x.amount_cents,0);
  const savings=budget.filter(x=>x.kind==='savings').reduce((s,x)=>s+x.amount_cents,0);
  const flex=expenses.filter(x=>x.importance==='flexible').sort((a,b)=>b.amount_cents-a.amount_cents);
  if(budget.length){
   lines.push('Budget mensuel déclaré (CAD) : revenus '+money(income)+', dépenses '+money(spend)+', épargne prévue '+money(savings)+'.');
   if(income>0)lines.push('Reste après dépenses et épargne : '+money(income-spend-savings)+'.');
   else lines.push('Aucun revenu renseigné : impossible de conclure sur ton solde réel.');
   const protectedRows=expenses.filter(x=>x.importance==='essential'||x.importance==='important');
   if(protectedRows.length)lines.push('À préserver : '+protectedRows.slice(0,8).map(x=>title(x)+' ('+money(x.amount_cents)+')').join(', ')+'.');
   if(flex.length){const total=flex.reduce((s,x)=>s+x.amount_cents,0),estimate=Math.floor(total*.1);lines.push('À examiner en premier : '+flex.slice(0,5).map(x=>title(x)+' ('+money(x.amount_cents)+')').join(', ')+'. Une baisse hypothétique de 10 % sur les dépenses flexibles donnerait '+money(estimate)+'/mois, soit '+money(estimate*12)+'/an. Ce n’est pas une économie garantie.');}
   else lines.push('Aucune dépense flexible identifiée. Je ne propose pas de supprimer tes besoins essentiels.');
   if(expenses.some(x=>x.importance==='unknown'))lines.push('Certaines dépenses restent à classer : vérifie leur importance avant de les réduire.');
   if(income>0&&income-spend-savings<0)lines.push('Le budget déclaré est déficitaire après épargne. Vérifie les montants, les dépenses flexibles et la faisabilité de l’objectif d’épargne avant toute décision.');
  }else lines.push('Ajoute tes revenus, dépenses et épargne mensuels dans Ma vie → Finances pour obtenir des calculs réels.');
 }
 const keep=priorities.filter(x=>x.importance==='essential'||x.importance==='important');
 const flex=priorities.filter(x=>x.importance==='flexible');
 const unknown=priorities.filter(x=>x.importance==='unknown');
 if(keep.length)lines.push('À préserver selon tes priorités : '+keep.slice(0,8).map(title).join(', ')+'.');
 if(flex.length)lines.push('Pistes à adapter : '+flex.slice(0,8).map(title).join(', ')+'. Choisis un changement réaliste et vérifie son effet avant de poursuivre.');
 if(unknown.length)lines.push('À clarifier avec toi : '+unknown.slice(0,8).map(title).join(', ')+'.');
 if(domain!=='finance'&&!priorities.length)lines.push('Je n’ai pas encore de priorités renseignées dans '+domains[domain]+'. Ajoute ce que tu veux préserver ou améliorer dans Ma vie.');
 return lines.join('\n\n');
}
export async function reviewDomain(domain){
 if(!Object.hasOwn(domains,domain))return 'Quel domaine veux-tu examiner ?';
 const rows=[];let truncated=false;
 for(let offset=0;offset<5000;offset+=500){const batch=await data('personal_review_items','?select=id,domain,title,importance,kind,amount_cents,detail&domain=eq.'+domain+'&order=id.asc&limit=500&offset='+offset);rows.push(...batch);if(batch.length<500)break;if(offset===4500)truncated=true;}
 let out=analyzeItems(rows,domain);
 if(domain==='tasks'){
  const today=dateKey();await materialize(today,today);const tasks=await data('personal_tasks','?select=title,due_date,priority,completed&skipped=eq.false&completed=eq.false&due_date=lte.'+today+'&order=due_date.asc,id.asc&limit=100');
  if(tasks.length){const high=tasks.filter(x=>x.priority==='high');out+='\n\nTâches ouvertes arrivées à échéance : '+tasks.length+(tasks.length===100?' ou plus':'')+'. '+(high.length?'Commence par une priorité haute, par exemple « '+high[0].title+' ».':'Choisis une tâche à échéance proche, par exemple « '+tasks[0].title+' ».');}
 }
 if(domain==='notes'){const notes=await data('personal_notes','?select=id,title&order=created_at.desc,id.desc&limit=10');if(notes.length)out+='\n\nTu as '+notes.length+(notes.length===10?' ou plus':'')+' note(s) récente(s). Examine les idées qui nécessitent une prochaine action.';}
 if(truncated)out+='\n\nAnalyse partielle : limite de 5 000 éléments atteinte.';
 if(sources[domain])out+='\n\nUne ressource publique de référence est accessible dans Ma vie → '+domains[domain]+'.';
 return out;
}
