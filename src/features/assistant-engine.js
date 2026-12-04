import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').trim();
const shift=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
export function classify(text){
 const n=normalize(text).replace(/[?!.,]+$/,'').trim();
 const task=/\btaches?\b/.test(n);
 const note=/\bnotes?\b/.test(n);
 if(/\b(?:ne|n)\s+.{0,40}\bpas\b|\b(?:sans|pas besoin de)\b/.test(n))return 'unknown';
 if(/^(?:ajoute|cree|planifie|rajoute|enregistre) (?:une |la )?tache\s*:/.test(n))return 'addTask';
 if(/^(?:ajoute|cree|ecris) (?:une |la )?note\s*:/.test(n))return 'addNote';
 if(/^(?:souviens|te souviens|tu te souviens|qu as tu retenu|memoire\s*:|rappelle moi ce que)/.test(n))return 'memory';
 if(task){
  if(/\b(?:supprim\w*|effac\w*|modifi\w*|deplac\w*|report\w*|terminer|coch\w*|decoch\w*|annul\w*|chang\w*)\b/.test(n))return 'taskEdit';
  if(/\b(?:ajout\w*|cre\w*|planifi\w*|rajout\w*|enregistr\w*)\b/.test(n))return 'taskCreateHelp';
  if(/\b(?:conseils?|prioris\w*|organis\w*|amelior\w*|gerer|gestion|productivite)\b/.test(n))return 'taskAdvice';
  if(/\b(?:en retard|retard|en souffrance)\b/.test(n))return 'overdue';
  if(/^(?:mes |les |quelles sont mes |quelles sont les |quelles |montre(?: moi)? (?:mes |les )?|affiche(?: moi)? (?:mes |les )?|liste(?: moi)? (?:mes |les )?|donne(?: moi)? (?:mes |les )?|dis(?: moi)? (?:mes |les )?|combien (?:de |j ai de )?|ai je des |est ce que j ai des )?taches?(?:\s+(?:du jour|de la journee|d aujourd hui|aujourd hui|pour aujourd hui|demain|pour demain|cette semaine|de la semaine|pour cette semaine|de demain|restantes|a faire|terminees|en cours))*$/.test(n)
    || /^(?:peux tu|pourrais tu|est ce que tu peux) (?:me )?(?:montrer|afficher|lister|donner|dire) (?:mes |les )?taches?\b/.test(n))return 'tasks';
  return 'taskClarify';
 }
 if(note){
  if(/^(?:mes notes|(?:montre|affiche|liste) (?:moi )?mes notes|notes?(?: sur| contenant)\s*[: ]|recherche\s*:)/.test(n))return 'notes';
  return 'unknown';
 }
 if(/\b(budget|finances?|depenses?|epargne|argent)\b/.test(n))return 'finance';
 if(/\b(entrainement|sante|nutrition|repas|sport)\b/.test(n))return 'health';
 if(/\b(objectifs?)\b/.test(n))return 'goals';
 if(/^(?:fais(?: moi)? (?:un |le )?|prepare(?: moi)? (?:ma |la )?|organise(?: moi)? (?:ma |la )?)?(?:bilan(?: de)? (?:ma |la )?journee|journee|bilan du jour|planning du jour)$/.test(n))return 'brief';
 if(/^(?:qu est ce que|que) (?:j ai|dois je) (?:a )?faire\b/.test(n))return 'tasks';
 if(/^(salut|bonjour|bonsoir|hello|allo|coucou)$/.test(n))return 'hello';
 return 'unknown';
}
export function taskRange(text,now=new Date()){
 const n=normalize(text);const today=dateKey(now);
 if(/\bdemain\b/.test(n)){const d=dateKey(shift(now,1));return [d,d,'demain'];}
 if(/\bsemaine\b/.test(n)){const start=shift(now,-(now.getDay()+6)%7),end=shift(start,6);return [dateKey(start),dateKey(end),'cette semaine'];}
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
export async function answer(text,{history=[],privateMode=false,approve=()=>false}={}){
 const kind=classify(text),n=normalize(text);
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
  const [a,b,label]=taskRange(text);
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
 if(kind==='finance')return 'Le module Budget n’est pas encore relié à mon moteur. Je ne peux pas analyser tes dépenses réelles pour l’instant. Une fois tes revenus et dépenses disponibles, je pourrai calculer ton solde, repérer les catégories qui augmentent et proposer des économies.';
 if(kind==='health')return 'Le suivi santé et entraînement reste à intégrer. Je pourrai ensuite utiliser tes séances et habitudes enregistrées pour te proposer des améliorations.';
 if(kind==='goals')return 'Le suivi des objectifs reste à intégrer. Je pourrai ensuite calculer ta progression et te proposer les prochaines étapes.';
 if(kind==='hello')return 'Salut ! Je peux consulter tes tâches, préparer ta journée, retrouver tes notes et enregistrer de nouvelles tâches ou notes.';
 return 'Je ne reconnais pas encore cette demande. Essaie « Mes tâches aujourd’hui », « Mes tâches cette semaine », « Bilan de ma journée », « Mes notes », « Notes sur : budget », « Ajoute une tâche : Épicerie » ou « Ajoute une note : Idée | contenu ».';
}
