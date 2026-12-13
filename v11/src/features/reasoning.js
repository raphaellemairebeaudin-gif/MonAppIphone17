import {normalize} from './intent.js';
import {data} from '../core/data.js';
import {domains,analyzeItems} from './review-engine.js';
import {materialize} from './task-store.js';
import {dateKey} from '../core/dom.js';
const allowed=new Set(Object.keys(domains));
const fmt=c=>new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD'}).format(c/100);
export function analysisPlan(text,intent){
 const n=normalize(text);
 const ask=/\b(?:analys\w*|compar\w*|conseil\w*|optimis\w*|amelior\w*|organis\w*|economis\w*|reduire|prioris\w*|bilan|plan d action|comment)\b/.test(n);
 const mutation=/\b(?:ajout\w*|creer?|supprim\w*|effac\w*|enregistr\w*|modifi\w*|annul\w*|transfert|transferer|achete\w*|paie\w*)\b/.test(n);
 if(intent.kind==='multi'&&ask&&!mutation&&Array.isArray(intent.domains)){
  const topics=[...new Set(intent.domains)].filter(x=>allowed.has(x));
  if(topics.length>=2)return {...intent,kind:'combinedReview',domains:topics,confidence:'recognized'};
 }
 if(['domainAdvice','domainQuery'].includes(intent.kind)&&intent.topic==='finance'&&/\b(?:economis\w*|epargne|economies?|reduire|compar\w*|optimis\w*)\b/.test(n))return {...intent,kind:'budgetOptions',confidence:'recognized'};
 return intent;
}
export function budgetScenarios(rows){
 const budget=rows.filter(x=>x.domain==='finance'&&Number.isSafeInteger(x.amount_cents)&&x.amount_cents>0);
 const total=k=>budget.filter(x=>x.kind===k).reduce((s,x)=>s+x.amount_cents,0);
 const incomes=total('income'),expenses=total('expense'),saved=total('savings');
 const flexible=budget.filter(x=>x.kind==='expense'&&x.importance==='flexible').sort((a,b)=>b.amount_cents-a.amount_cents);
 const adjustable=flexible.reduce((s,x)=>s+x.amount_cents,0);
 const unknown=budget.filter(x=>x.kind==='expense'&&x.importance==='unknown');
 const balance=incomes-expenses-saved;
 const scenarios=[5,10,20].map(percent=>({percent,monthly:Math.floor(adjustable*percent/100)}));
 return {incomes,expenses,saved,balance,flexible,adjustable,unknown,scenarios,hasIncome:budget.some(x=>x.kind==='income')};
}
export function explainBudget(rows,request){
 const x=budgetScenarios(rows);
 const lines=[analyzeItems(rows,'finance')];
 if(!x.adjustable){lines.push('Je ne peux pas comparer des économies réalistes tant que tu n’as pas identifié de dépenses flexibles. Je ne réduis pas les dépenses essentielles ou importantes par défaut.');return lines.join('\n\n');}
 lines.push('Trois scénarios sur les dépenses que tu as toi-même classées comme flexibles :\n'+x.scenarios.map(s=>'• '+s.percent+' % : '+fmt(s.monthly)+'/mois, soit '+fmt(s.monthly*12)+'/an'+(x.hasIncome?' ; reste mensuel estimé '+fmt(x.balance+s.monthly):'')).join('\n'));
 const deficit=x.hasIncome&&x.balance<0;
 const best=deficit?x.scenarios.find(s=>x.balance+s.monthly>=0):x.scenarios[0];
 lines.push(best?'Je commencerais par le scénario de '+best.percent+' %, '+(deficit?'car il couvre le déficit déclaré dans cette simulation.':'car il limite les changements à tes habitudes.'):'Même le scénario de 20 % ne couvre pas le déficit déclaré. Vérifie tes montants et examine d’autres solutions avant de prendre une décision.');
 if(x.flexible.length)lines.push('Première piste à examiner : « '+x.flexible[0].title+' », car c’est la dépense flexible la plus élevée enregistrée. Vérifie qu’une réduction est réaliste.');
 if(x.unknown.length)lines.push(x.unknown.length+' dépense(s) non classée(s) : leur importance doit être confirmée.');
 lines.push('Hypothèses : revenus et autres dépenses inchangés; montants mensuels déclarés, pas de prix vérifiés ni d’économies garanties. Rien n’a été modifié.');
 return lines.join('\n\n');
}
async function loadRows(domain){
 const rows=[];for(let offset=0;offset<5000;offset+=500){const batch=await data('personal_review_items','?select=id,domain,title,importance,kind,amount_cents,detail&domain=eq.'+domain+'&order=id.asc&limit=500&offset='+offset);rows.push(...batch);if(batch.length<500)return {rows,partial:false};}return {rows,partial:true};
}
export async function budgetReview(text){const {rows,partial}=await loadRows('finance');return (partial?'Analyse partielle : 5 000 éléments consultés.\n\n':'')+explainBudget(rows,text);}
export function connectDomains(groups){
 const topics=new Set(groups.map(g=>g.domain));
 const protect=groups.flatMap(g=>g.rows.filter(x=>x.importance==='essential'||x.importance==='important').filter(x=>x.kind==='priority'||x.kind==='expense').map(x=>({domain:g.domain,title:x.title})));
 const flexible=groups.flatMap(g=>g.rows.filter(x=>x.importance==='flexible'&&x.kind==='priority').map(x=>({domain:g.domain,title:x.title})));
 const lines=[];
 if(protect.length)lines.push('Points à préserver selon tes choix : '+protect.slice(0,8).map(x=>x.title+' ('+domains[x.domain]+')').join(', ')+'.');
 if(topics.has('finance')&&topics.has('health'))lines.push('Je privilégierais les économies sur les dépenses flexibles plutôt que de sacrifier les habitudes de santé auxquelles tu tiens. Je ne peux pas attribuer automatiquement une dépense à une habitude sans lien enregistré.');
 if(topics.has('tasks')&&(topics.has('health')||topics.has('goals')))lines.push('Réserve d’abord du temps aux obligations proches, puis planifie une prochaine action réaliste pour tes priorités personnelles. Je ne connais pas encore tes disponibilités horaires.');
 if(topics.has('finance')&&topics.has('goals'))lines.push('Compare le reste mensuel à ton objectif avant de prévoir une nouvelle dépense. Sans montant ni échéance d’objectif enregistrés, je ne peux pas calculer un délai.');
 if(flexible.length)lines.push('Éléments à ajuster en premier : '+flexible.slice(0,6).map(x=>x.title+' ('+domains[x.domain]+')').join(', ')+'.');
 if(!lines.length)lines.push('Choisis une priorité commune à ces domaines, puis une petite action mesurable. Les informations actuelles ne permettent pas de déterminer davantage de liens.');
 return lines.join('\n\n');
}
export async function combinedReview(intent){
 const chosen=[...new Set(intent.domains||[])].filter(x=>allowed.has(x));
 if(chosen.length<2)return 'Quels domaines veux-tu comparer ?';
 const results=await Promise.allSettled(chosen.map(async domain=>({domain,...await loadRows(domain)})));
 const groups=results.filter(x=>x.status==='fulfilled').map(x=>x.value);
 if(!groups.length)return 'Je n’ai pas pu consulter les informations nécessaires.';
 const sections=groups.map(g=>domains[g.domain]+' :\n'+(g.domain==='finance'?explainBudget(g.rows,''):analyzeItems(g.rows,g.domain))+(g.partial?'\nAnalyse partielle.':''));
 if(chosen.includes('tasks')){
  try{const today=dateKey();await materialize(today,today);const rows=await data('personal_tasks','?select=title,priority,due_date&skipped=eq.false&completed=eq.false&due_date=lte.'+today+'&order=due_date.asc,id.asc&limit=100');if(rows.length){const first=rows.find(x=>x.priority==='high')||rows[0];sections.push('Tâches ouvertes : '+rows.length+(rows.length===100?' ou plus':'')+'. Première piste : '+first.title+'.');}}
  catch{sections.push('La liste des tâches n’a pas pu être vérifiée.');}
 }
 return sections.join('\n\n')+'\n\nConseil commun :\n'+connectDomains(groups)+(groups.length<chosen.length?'\n\nCertains domaines sont indisponibles : analyse incomplète.':'')+'\n\nAucune décision ni modification de données personnelles n’a été effectuée; les occurrences de tâches sont générées comme lors de la consultation habituelle.';
}
