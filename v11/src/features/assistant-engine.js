import {exactTasks} from './task-mutation.js';
import {activityReport} from './activity.js';
import {transactionsReport} from './transaction-import.js';
import {extractPreferences,preferenceContext} from './personal-memory.js';
import {loadGoals,goalSummary} from './goals.js';
import {getInsights} from './insights.js';
import {analysisPlan,budgetReview,combinedReview} from './reasoning.js';
import {verifyUnderstanding} from './understanding-check.js';
import {materialize,createTask} from './task-store.js';
import {repeatLabel} from './recurrence.js';
import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
import {reviewDomain} from './review-engine.js';
import {interpret,normalize} from './intent.js?v=6.16';
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
export function classify(text){return interpret(text).kind;}
export function taskRange(text,now=new Date()){
 const n=normalize(text);const today=dateKey(now);
 if(/\bapres demain\b/.test(n)){const d=dateKey(shift(now,2));return [d,d,'après-demain'];}
 if(/\bhier\b/.test(n)){const d=dateKey(shift(now,-1));return [d,d,'hier'];}
 if(/\bdemain\b/.test(n)){const d=dateKey(shift(now,1));return [d,d,'demain'];}
 if(/\bsemaine\b/.test(n)){const next=/semaine prochaine/.test(n),start=shift(now,-(now.getDay()+6)%7+(next?7:0)),end=shift(start,6);return [dateKey(start),dateKey(end),next?'la semaine prochaine':'cette semaine'];}
 return [today,today,'aujourd’hui'];
}
async function readAll(table,query){const rows=[];for(let offset=0;offset<10000;offset+=500){const page=await data(table,query+'&limit=500&offset='+offset);rows.push(...page);if(page.length<500)return {rows,truncated:false};}return {rows,truncated:true};}
export function summarizeTasks(rows,label,now=dateKey(),truncated=false){
 const done=rows.filter(x=>x.completed).length,pending=rows.filter(x=>!x.completed);
 pending.sort((a,b)=>Number(b.priority==='high')-Number(a.priority==='high')||a.due_date.localeCompare(b.due_date));
 if(!rows.length)return 'Aucune tâche prévue '+label+'. Tu peux en ajouter depuis le chat ou l’espace Tâches.';
 let out=(truncated?'Sur les tâches consultées : ':'')+done+' tâche(s) terminée(s) sur '+rows.length+' '+label+'.';
 if(!pending.length)return out+' Tout est terminé !';
 out+='\n\nÀ faire ('+pending.length+') :\n'+pending.slice(0,12).map(x=>'• '+x.title+' — '+x.due_date+(x.priority==='high'?' (priorité haute)':'')).join('\n');
 if(pending.length>12)out+='\n… et '+(pending.length-12)+' autre(s).';
 const first=pending.find(x=>x.due_date<=now)||pending[0];
 return out+'\n\nMon conseil : commence par « '+first.title+' »'+(first.due_date>now?' à la date prévue.':'.') ;
}
export async function answer(text,{history=[],context=null,resolvedIntent=null,knowledge=null,gaps=[],privateMode=false,approve=()=>false}={}){
 const intent=analysisPlan(text,resolvedIntent||verifyUnderstanding(text,interpret(text,context))),{kind,topic}=intent,n=normalize(text);
 const preferences=privateMode?[]:preferenceContext(history,text);
 const preferenceNote=preferences.length?'\n\nPréférences exprimées précédemment à prendre en compte : '+preferences.join(' ; ')+'. Vérifie qu’elles sont toujours valides.':'';
 const source=knowledge?.extract?'\n\nRepère public ('+(knowledge.provider||'Wikipédia')+', CC BY-SA) : '+knowledge.extract+'\nSource : '+knowledge.url:'';
 if(kind==='social'){
 if(intent.style==='identity')return 'Je suis ton assistant personnel. Je peux organiser tes tâches, notes et objectifs, analyser les données disponibles et retenir certaines expressions que tu m’enseignes. Mon moteur est local et je ne sais pas encore répondre librement à tous les sujets.';
 if(intent.style==='feeling')return intent.positive?'Ça fait plaisir à entendre ! Qu’est-ce qui a rendu ta journée agréable ?':'Qu’est-ce qui a rendu ta journée difficile ou te fait sentir comme ça ? Je peux t’aider à mettre de l’ordre dans tes idées.';
 return 'Je suis disponible pour discuter ou t’aider à organiser quelque chose. Et toi, comment se passe ta journée ?';
 }
 if(kind==='combinedReview')return (await combinedReview(intent))+preferenceNote+source;
 if(kind==='budgetOptions')return (await budgetReview(text))+preferenceNote+source;
 if(kind==='publicDefinition')return (knowledge?.hint||'Je ne dispose pas de définition vérifiée.')+(source||'\nLa recherche publique est indisponible.');
 if(kind==='uncertainAction')return intent.reason+' Je préfère vérifier ce détail plutôt que créer un élément incorrect. Quelle précision veux-tu que je respecte ?'+source;
 if(kind==='learning')return intent.valid?'Compris. Je retiens que « '+intent.phrase+' » signifie « '+intent.meaning+' ». Je pourrai réutiliser cette expression lorsqu’elle revient.':'Je peux apprendre une expression de consultation ou de conseil, mais pas une commande qui modifie ou supprime des données. Peux-tu préciser ce que tu souhaites consulter ?';
 if(kind==='addTask'||kind==='addNote'){
  if(privateMode)return 'Le mode temporaire ne crée pas de données permanentes. Réactive la mémoire pour enregistrer un élément.';
  const raw=intent.raw||'';
  if(kind==='addTask'){
   const payload=intent.payload;
   if(!payload||payload.error)return payload?.error||'Quelle tâche veux-tu ajouter ?';
   const repeat=repeatLabel(payload.recurrence);
   if(!await approve('Créer « '+payload.title+' » '+(repeat?'— '+repeat+' — à partir du ':'pour le ')+payload.due_date+(payload.reminder_time?' · Rappel à '+payload.reminder_time:'')+' ?'))return 'Création annulée.';
   await createTask(payload);
   return 'Tâche ajoutée : '+payload.title+' — '+(repeat?repeat+' à partir du ':'')+payload.due_date+(payload.reminder_time?' · Rappel '+payload.reminder_time:'')+'.';
  }
  const split=raw.indexOf('|'),title=(split<0?raw:raw.slice(0,split)).trim(),body=split<0?'':raw.slice(split+1).trim();
  if(!title||title.length>200||body.length>50000)return 'Utilise un titre de 200 caractères maximum et un contenu de 50 000 caractères maximum.';
  if(!await approve('Créer la note « '+title+' » ?'))return 'Création annulée.';
  const rows=await data('personal_notes','','POST',{title,body});if(!rows?.length)throw Error('Création non confirmée');
  return 'Note ajoutée : '+title+'.';
 }
 if(kind==='taskToggle'){
  if(privateMode)return 'Le mode temporaire ne modifie pas tes tâches.';
  const today=dateKey();await materialize(today,today);
  const {rows,truncated}=await readAll('personal_tasks','?select=id,title,due_date,completed&skipped=eq.false&due_date=eq.'+today+'&order=id.asc');
  const found=exactTasks(rows,intent.title);
  if(truncated||found.length!==1)return found.length?'Plusieurs tâches peuvent correspondre. Ouvre Tâches pour choisir la bonne.':'Je ne trouve pas cette tâche exacte aujourd’hui. Donne-moi son titre complet ou ouvre Tâches.';
  const t=found[0];if(t.completed===intent.completed)return '« '+t.title+' » est déjà '+(t.completed?'terminée':'non terminée')+'.';
  if(!await approve((intent.completed?'Terminer':'Rouvrir')+' « '+t.title+' » aujourd’hui ?'))return 'Modification annulée.';
  const updated=await data('personal_tasks','?id=eq.'+encodeURIComponent(t.id)+'&completed=eq.'+t.completed,'PATCH',{completed:intent.completed});
  if(!updated?.length)return 'La tâche a changé entre-temps. Vérifie son état.';
  return '« '+t.title+' » est maintenant '+(intent.completed?'terminée.':'à faire.');
 }
 if(kind==='taskEdit')return 'Je comprends que tu veux modifier une tâche. Pour le moment, ouvre l’espace Tâches pour la cocher ou la supprimer. La modification depuis le chat reste à développer.';
 if(kind==='taskCreateHelp')return (intent.payload?.error||'Quelle tâche veux-tu ajouter et pour quel jour ?')+source;
 if(kind==='taskClarify')return 'Tu veux consulter tes tâches, en ajouter une, ou avoir des conseils pour mieux les organiser ?'+source;
 if(kind==='taskAdvice')return (await reviewDomain('tasks'))+source;
 if(kind==='overdue'){
  const {rows,truncated}=await readAll('personal_tasks','?select=id,title,due_date,completed,priority&skipped=eq.false&completed=eq.false&due_date=lt.'+dateKey()+'&order=due_date.asc,id.asc');
  return rows.length?summarizeTasks(rows,'en retard',dateKey(),truncated):'Tu n’as aucune tâche en retard.';
 }
 if(kind==='tasks'||kind==='brief'){
  const [a,b,label]=taskRange(intent.query||text);await materialize(a,b);
  const {rows,truncated}=await readAll('personal_tasks','?select=id,title,due_date,completed,priority&skipped=eq.false&due_date=gte.'+a+'&due_date=lte.'+b+'&order=due_date.asc,id.asc');
  let out;
  if(intent.filter){const filtered=rows.filter(x=>intent.filter==='done'?x.completed:!x.completed);out=filtered.length?filtered.length+' tâche(s) '+(intent.filter==='done'?'terminée(s)':'à faire')+' '+label+' :\n'+filtered.slice(0,12).map(x=>'• '+x.title+' — '+x.due_date).join('\n')+(filtered.length>12?'\n… et d’autres.':''):'Aucune tâche '+(intent.filter==='done'?'terminée':'à faire')+' '+label+'.';if(truncated)out+='\nAnalyse partielle.';}else out=summarizeTasks(rows,label,dateKey(),truncated);
  if(kind==='brief'){
   const overdue=await data('personal_tasks','?select=id,title,due_date&skipped=eq.false&completed=eq.false&due_date=lt.'+dateKey()+'&order=due_date.asc,id.asc&limit=6');
   if(overdue.length)out+='\n\nEn retard :\n'+overdue.slice(0,5).map(x=>'• '+x.title+' — '+x.due_date).join('\n')+(overdue.length>5?'\n… et d’autres.':'');
   out+='\n\nPour mieux organiser ta journée, réserve un moment aux priorités avant les tâches secondaires.';
  }
  return out;
 }
 if(kind==='notes'){
  const term=(intent.learned?intent.query:text).match(/(?:notes?\s+(?:sur|contenant)|recherche\s*:)\s*(.+?)\s*\??$/i)?.[1]?.trim();
  const {rows,truncated}=await readAll('personal_notes','?select=id,title,body,created_at&order=created_at.desc,id.desc');
  const found=term?rows.filter(x=>normalize(x.title+' '+x.body).includes(normalize(term))):rows;
  if(!found.length)return 'Aucune note correspondante'+(truncated?' dans les notes consultées.':'.');
  return (truncated?'Dans les notes consultées : ':'')+found.length+' note(s)'+(term?' correspondant à ta recherche':' enregistrée(s)')+'.\n\n'+found.slice(0,8).map(x=>'• '+x.title+(term&&x.body?' : '+x.body.slice(0,220):'')).join('\n')+(found.length>8?'\n… et d’autres.':'');
 }
 if(kind==='activity')return activityReport(!/\baujourd hui\b/.test(n));
 if(kind==='transactions')return transactionsReport();
 if(kind==='insights'){const x=await getInsights();return (x.items.length?x.items.map(i=>i.title+' : '+i.body).join('\n\n'):'Aucune alerte détectée dans les données consultées.')+(x.partial?'\nAnalyse partielle.':'');}
 if(kind==='preferences'){const p=extractPreferences(history);return p.length?'Voici les préférences que tu as exprimées :\n'+p.map(x=>'• '+x).join('\n'):'Je n’ai pas identifié de préférence explicite dans les messages consultés.';}
 if(kind==='memory'){
  const term=text.match(/(?:souviens[- ]toi de|souviens[- ]tu de|memoire\s*:|mémoire\s*:)\s*(.+?)\s*\??$/i)?.[1]?.trim();
  const {rows,truncated}=await readAll('agent_messages','?select=id,content,role,created_at&role=eq.user&order=created_at.desc,id.desc');
  const old=await readAll('agent_memory','?select=id,content,created_at&order=created_at.desc,id.desc');
  const all=[...rows,...old.rows].filter(x=>x.content!==text&&(!term||normalize(x.content).includes(normalize(term))));
  return all.length?'Voici des éléments enregistrés'+(term?' correspondant à ta recherche':' récemment')+' :\n\n'+all.slice(0,5).map(x=>'• '+x.content.slice(0,500)).join('\n')+(truncated||old.truncated?'\nRecherche limitée aux éléments consultés.':''):'Je n’ai trouvé aucun élément correspondant.';
 }
 if(kind==='domainQuery'&&topic==='goals')return goalSummary(await loadGoals());
 if(kind==='domainQuery'&&topic)return reviewDomain(topic);
 if(kind==='cancel')return 'D’accord, je laisse cette demande de côté.';
 if(kind==='thanks')return 'Avec plaisir !';
 if(kind==='negative')return 'D’accord. Je ne vais pas lancer cette action. Dis-moi ce que tu préfères.';
 if(kind==='ambiguousConfirmation')return 'À quoi veux-tu répondre exactement ? Je préfère vérifier avant de faire une action.';
 if(kind==='multi')return 'Tu évoques plusieurs sujets. Lequel veux-tu traiter en premier, ou souhaites-tu comparer les deux ?';
 if(kind==='noteAction')return 'Que souhaites-tu noter ou modifier ?';
 if(kind==='noteAdvice')return (await reviewDomain('notes'))+source;
 if(kind==='topicClarify'){const labels={tasks:'tes tâches',notes:'tes notes',finance:'tes finances',health:'ta santé',goals:'tes objectifs',mail:'tes courriels',interests:'tes intérêts',daily:'ton quotidien'};return 'Tu me parles de '+labels[topic]+'. Souhaites-tu un conseil, consulter des informations ou préparer une action ?'+source;}
 if(kind==='domainAction')return 'Je comprends que tu souhaites agir sur ce sujet. Ce module ne permet pas encore de faire cette modification depuis le chat. Je n’ai rien modifié.';
 if(kind==='domainAdvice'&&topic==='health')return (await reviewDomain(topic))+'\n\n'+(await activityReport())+preferenceNote+source;
 if(kind==='domainAdvice'&&topic==='goals')return goalSummary(await loadGoals())+preferenceNote+source;
 if(kind==='domainAdvice'&&topic)return (await reviewDomain(topic))+preferenceNote+source;
 if(kind==='domainQuery')return 'Ce domaine n’est pas encore connecté à mes données. Je peux t’aider à préciser ton besoin, mais je ne vais pas inventer de résultat.';
 if(kind==='hello')return 'Salut ! Je peux consulter tes tâches, préparer ta journée, retrouver tes notes et enregistrer de nouvelles tâches ou notes.';
 return 'Je ne suis pas certain de comprendre ce que tu souhaites.'+(gaps.length?' Certaines formes ne figurent pas dans mon lexique courant : '+gaps.join(', ')+'. Elles peuvent être des noms, des fautes ou des termes spécialisés.':'')+' Peux-tu préciser le résultat que tu veux obtenir ?'+source;
}
