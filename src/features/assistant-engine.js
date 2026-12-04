import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
import {interpret,normalize} from './intent.js';
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
export function classify(text){return interpret(text).kind;}
export function taskRange(text,now=new Date()){
 const n=normalize(text);const today=dateKey(now);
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
export async function answer(text,{history=[],context=null,privateMode=false,approve=()=>false}={}){
 const intent=interpret(text,context),{kind,topic}=intent,n=normalize(text);
 if(kind==='addTask'||kind==='addNote'){
  if(privateMode)return 'Le mode temporaire ne crée pas de données permanentes. Réactive la mémoire pour enregistrer un élément.';
  const raw=text.slice(text.indexOf(':')+1).trim();
  if(!raw)return 'Indique le contenu après les deux-points.';
  if(kind==='addTask'){
   const m=raw.match(/\s+\[(\d{4}-\d{2}-\d{2})\]\s*$/),due=m?m[1]:dateKey(),title=m?raw.slice(0,m.index).trim():raw;
   const parsed=new Date(due+'T12:00:00');
   if(!title||title.length>300||!Number.isFinite(parsed.getTime())||dateKey(parsed)!==due)return 'Titre ou date invalide. Exemple : Ajoute une tâche : Épicerie [2026-12-05]';
   if(!approve('Créer la tâche « '+title+' » pour le '+due+' ?'))return 'Création annulée.';
   const rows=await data('personal_tasks','','POST',{title,due_date:due,priority:'normal'});if(!rows?.length)throw Error('Création non confirmée');
   return 'Tâche ajoutée : '+title+' — '+due+'.';
  }
  const split=raw.indexOf('|'),title=(split<0?raw:raw.slice(0,split)).trim(),body=split<0?'':raw.slice(split+1).trim();
  if(!title||title.length>200||body.length>50000)return 'Utilise un titre de 200 caractères maximum et un contenu de 50 000 caractères maximum.';
  if(!approve('Créer la note « '+title+' » ?'))return 'Création annulée.';
  const rows=await data('personal_notes','','POST',{title,body});if(!rows?.length)throw Error('Création non confirmée');
  return 'Note ajoutée : '+title+'.';
 }
 if(kind==='taskEdit')return 'Je comprends que tu veux modifier une tâche. Pour le moment, ouvre l’espace Tâches pour la cocher ou la supprimer. La modification depuis le chat reste à développer.';
 if(kind==='taskCreateHelp')return 'Quelle tâche veux-tu ajouter ? Écris « Ajoute une tâche : » suivi du nom, et éventuellement de la date entre crochets.';
 if(kind==='taskClarify')return 'Tu veux consulter tes tâches, en ajouter une, ou avoir des conseils pour mieux les organiser ?';
 if(kind==='taskAdvice')return 'Pour mieux gérer tes tâches, choisis une à trois priorités par jour, découpe les tâches longues en petites étapes et réserve un moment précis pour les réaliser. Tu peux me demander un bilan de ta journée pour appliquer ces conseils à tes tâches.';
 if(kind==='overdue'){
  const {rows,truncated}=await readAll('personal_tasks','?select=id,title,due_date,completed,priority&completed=eq.false&due_date=lt.'+dateKey()+'&order=due_date.asc,id.asc');
  return rows.length?summarizeTasks(rows,'en retard',dateKey(),truncated):'Tu n’as aucune tâche en retard.';
 }
 if(kind==='tasks'||kind==='brief'){
  const [a,b,label]=taskRange(intent.query||text);
  const {rows,truncated}=await readAll('personal_tasks','?select=id,title,due_date,completed,priority&due_date=gte.'+a+'&due_date=lte.'+b+'&order=due_date.asc,id.asc');
  let out=summarizeTasks(rows,label,dateKey(),truncated);
  if(kind==='brief'){
   const overdue=await data('personal_tasks','?select=id,title,due_date&completed=eq.false&due_date=lt.'+dateKey()+'&order=due_date.asc,id.asc&limit=6');
   if(overdue.length)out+='\n\nEn retard :\n'+overdue.slice(0,5).map(x=>'• '+x.title+' — '+x.due_date).join('\n')+(overdue.length>5?'\n… et d’autres.':'');
   out+='\n\nPour mieux organiser ta journée, réserve un moment aux priorités avant les tâches secondaires.';
  }
  return out;
 }
 if(kind==='notes'){
  const term=text.match(/(?:notes?\s+(?:sur|contenant)|recherche\s*:)\s*(.+?)\s*\??$/i)?.[1]?.trim();
  const {rows,truncated}=await readAll('personal_notes','?select=id,title,body,created_at&order=created_at.desc,id.desc');
  const found=term?rows.filter(x=>normalize(x.title+' '+x.body).includes(normalize(term))):rows;
  if(!found.length)return 'Aucune note correspondante'+(truncated?' dans les notes consultées.':'.');
  return (truncated?'Dans les notes consultées : ':'')+found.length+' note(s)'+(term?' correspondant à ta recherche':' enregistrée(s)')+'.\n\n'+found.slice(0,8).map(x=>'• '+x.title+(term&&x.body?' : '+x.body.slice(0,220):'')).join('\n')+(found.length>8?'\n… et d’autres.':'');
 }
 if(kind==='memory'){
  const term=text.match(/(?:souviens[- ]toi de|souviens[- ]tu de|memoire\s*:|mémoire\s*:)\s*(.+?)\s*\??$/i)?.[1]?.trim();
  const {rows,truncated}=await readAll('agent_messages','?select=id,content,role,created_at&role=eq.user&order=created_at.desc,id.desc');
  const old=await readAll('agent_memory','?select=id,content,created_at&order=created_at.desc,id.desc');
  const all=[...rows,...old.rows].filter(x=>x.content!==text&&(!term||normalize(x.content).includes(normalize(term))));
  return all.length?'Voici des éléments enregistrés'+(term?' correspondant à ta recherche':' récemment')+' :\n\n'+all.slice(0,5).map(x=>'• '+x.content.slice(0,500)).join('\n')+(truncated||old.truncated?'\nRecherche limitée aux éléments consultés.':''):'Je n’ai trouvé aucun élément correspondant.';
 }
 if(kind==='domainQuery'&&topic==='finance')return 'Le module Budget n’est pas encore relié à mon moteur. Je ne peux pas analyser tes dépenses réelles pour l’instant. Une fois tes revenus et dépenses disponibles, je pourrai calculer ton solde, repérer les catégories qui augmentent et proposer des économies.';
 if(kind==='domainQuery'&&topic==='health')return 'Le suivi santé et entraînement reste à intégrer. Je pourrai ensuite utiliser tes séances et habitudes enregistrées pour te proposer des améliorations.';
 if(kind==='domainQuery'&&topic==='goals')return 'Le suivi des objectifs reste à intégrer. Je pourrai ensuite calculer ta progression et te proposer les prochaines étapes.';
 if(kind==='thanks')return 'Avec plaisir !';
 if(kind==='negative')return 'D’accord. Je ne vais pas lancer cette action. Dis-moi ce que tu préfères.';
 if(kind==='ambiguousConfirmation')return 'À quoi veux-tu répondre exactement ? Je préfère vérifier avant de faire une action.';
 if(kind==='multi')return 'Tu évoques plusieurs sujets. Lequel veux-tu traiter en premier, ou souhaites-tu comparer les deux ?';
 if(kind==='noteAction')return 'Tu veux créer ou modifier une note ? Pour créer une note, écris « Ajoute une note : titre | contenu ». Pour modifier une note existante, ouvre l’espace Notes.';
 if(kind==='noteAdvice')return 'Je te conseille de donner un titre précis à chaque note, puis de regrouper les idées par sujet. Tu peux rechercher les notes d’un sujet en écrivant « Notes sur : sujet ».';
 if(kind==='topicClarify'){const labels={tasks:'tes tâches',notes:'tes notes',finance:'tes finances',health:'ta santé',goals:'tes objectifs',mail:'tes courriels',interests:'tes intérêts',daily:'ton quotidien'};return 'Tu me parles de '+labels[topic]+'. Souhaites-tu un conseil, consulter des informations ou préparer une action ?';}
 if(kind==='domainAction')return 'Je comprends que tu souhaites agir sur ce sujet. Ce module ne permet pas encore de faire cette modification depuis le chat. Je n’ai rien modifié.';
 if(kind==='domainAdvice'){
  const advice={finance:'Pour améliorer ton budget, commence par distinguer les dépenses fixes des dépenses variables, puis fixe une somme d’épargne réaliste. Je ne peux pas encore calculer tes dépenses réelles.',health:'Commence par un objectif réaliste et une routine progressive. Le suivi santé n’est pas encore connecté, donc je ne peux pas personnaliser ce conseil à partir de tes données.',goals:'Définis un résultat mesurable, une échéance réaliste et une prochaine action concrète. Le suivi automatique des objectifs reste à connecter.',mail:'Sépare les courriels qui demandent une action de ceux qui sont informatifs. Je n’ai pas encore accès à tes boîtes courriel.',interests:'Choisis une activité qui t’intéresse et réserve un moment régulier pour la pratiquer.',daily:'Commence par une petite routine réaliste et transforme les actions précises en tâches datées.'};return advice[topic]||'Quel résultat souhaites-tu obtenir ?';
 }
 if(kind==='domainQuery')return 'Ce domaine n’est pas encore connecté à mes données. Je peux t’aider à préciser ton besoin, mais je ne vais pas inventer de résultat.';
 if(kind==='hello')return 'Salut ! Je peux consulter tes tâches, préparer ta journée, retrouver tes notes et enregistrer de nouvelles tâches ou notes.';
 return 'Je ne reconnais pas encore cette demande. Essaie « Mes tâches aujourd’hui », « Mes tâches cette semaine », « Bilan de ma journée », « Mes notes », « Notes sur : budget », « Ajoute une tâche : Épicerie » ou « Ajoute une note : Idée | contenu ».';
}
