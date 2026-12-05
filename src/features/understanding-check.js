import {normalize} from './intent.js?v=6.16';
// Heuristic coverage check, not a linguistic model or a probability of correctness.
// User-provided titles are opaque data. A subordinate instruction inside a title is not.
export function verifyUnderstanding(text,intent){
 const n=normalize(text);
 if(['unknown','multi','taskCreateHelp','taskClarify','topicClarify','ambiguousConfirmation'].includes(intent.kind))return {...intent,confidence:'uncertain'};
 if(intent.kind==='addTask'){
  const title=normalize(intent.payload?.title||'');
  const unparsed=title.match(/\b(?:je (?:veux|veut|voudrais|souhaite)|j aimerais|il faut que|pour que|afin que|qu elle (?:soit|sois)|qu il (?:soit|sois)|a condition que|sauf si|except[eé]|jusqu au|a partir de|au plus tard|en alternance|une fois par|par mois|par semaine|chaque|tous les|toutes les|recur\w*|repet\w*)\b/);
  const time=title.match(/\b(?:[01]?\d|2[0-3])\s*(?:h(?:\s*[0-5]\d)?|heures?|:[0-5]\d)\b/);
  if(unparsed||time)return {kind:'uncertainAction',topic:'tasks',reason:'Une condition, une fréquence ou une heure semble encore présente dans le nom de la tâche.',confidence:'uncertain'};
  if(/\b(?:et puis|ensuite|puis)\b/.test(title))return {kind:'uncertainAction',topic:'tasks',reason:'Ta phrase semble contenir plusieurs actions.',confidence:'uncertain'};
 }
 if(intent.kind==='addNote'&&/\b(?:et ensuite|puis ajoute|et rappelle moi|et cree une tache)\b/.test(normalize(intent.raw||'')))return {kind:'uncertainAction',topic:'notes',reason:'Ta demande semble contenir plusieurs actions distinctes.',confidence:'uncertain'};
 return {...intent,confidence:'recognized'};
}
// Public search never accepts user text, tokens, names, or amounts. Only fixed topics.
// A dictionary definition is not authorization to execute an action.
const publicTopics=Object.freeze({tasks:'organisation tâches récurrence calendrier',finance:'budget épargne gestion dépenses',health:'habitudes santé activité physique',notes:'organisation notes personnelles',goals:'objectifs planification',mail:'organisation courriels',interests:'loisirs habitudes',daily:'organisation vie quotidienne'});
export function safePublicQuery(topic){return Object.hasOwn(publicTopics,topic)?publicTopics[topic]:null;}
