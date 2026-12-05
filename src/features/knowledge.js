import {lookupLearned,generalQuestion} from '../training/knowledge-catalog.js?v=7.4';
import {syncTraining} from '../training/cloud.js?v=7.4';
import {normalize,interpret} from './intent.js';
import {verifyUnderstanding} from './understanding-check.js';
// Never send user text to the public source. Only constant public article titles.
const catalog=Object.freeze([
 {id:'recurrence',pattern:/\b(?:recur\w*|periodicite|periodique|hebdomadaire|quotidien\w*)\b/,page:'Périodicité',hint:'Une tâche récurrente se répète selon une fréquence. Les jours de semaine et intervalles en jours sont pris en charge.'},
 {id:'budget',pattern:/\b(?:budget|budgetaire|epargne|revenus?|depenses?|economis\w*)\b/,page:'Budget',hint:'Un budget compare les ressources et dépenses prévues.'},
 {id:'productivity',pattern:/\b(?:productivite|prioris\w*|organisation du temps|gestion du temps)\b/,page:'Gestion du temps',hint:'La gestion du temps aide à organiser ses priorités.'},
 {id:'health',pattern:/\b(?:activite physique|entrainement|sport)\b/,page:'Activité physique',hint:'L’activité physique peut contribuer à une routine de santé.'},
 {id:'nutrition',pattern:/\b(?:nutrition|alimentation)\b/,page:'Nutrition',hint:'Les besoins nutritionnels varient selon la personne.'},
 {id:'sleep',pattern:/\bsommeil\b/,page:'Sommeil',hint:'Le sommeil contribue à la récupération.'},
 {id:'goal',pattern:/\b(?:objectifs?|motivation)\b/,page:'Objectif (but)',hint:'Un objectif décrit un résultat à atteindre.'},
 {id:'mail',pattern:/\b(?:courriels?|emails?|mails?)\b/,page:'Courrier électronique',hint:'Un courrier électronique est un message numérique.'},
 {id:'notes',pattern:/\b(?:prise de notes|notes?)\b/,page:'Prise de notes',hint:'La prise de notes sert à conserver des informations.'}
]);
const cache=new Map();let vocabularyPromise=null;
export function parseVocabulary(raw){const set=new Set();for(const line of raw.split(/\r?\n/)){const word=line.split(' ')[0];if(word)set.add(normalize(word));}return set;}
async function vocabulary(){
 if(!vocabularyPromise)vocabularyPromise=(async()=>{
  const res=await fetch(new URL('../../assets/fr-frequency-50k.txt',import.meta.url),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4000)});
  if(!res.ok)throw Error('Lexique indisponible');
  const body=await res.text();if(body.length>1000000)throw Error('Lexique invalide');
  return parseVocabulary(body);
 })().catch(()=>{vocabularyPromise=null;return null;});
 return vocabularyPromise;
}
export function lexicalGaps(text,words){
 if(!words)return [];
 const tokens=[...text.matchAll(/\p{L}{4,}/gu)].map(m=>m[0]);
 return [...new Set(tokens.filter(x=>!words.has(normalize(x))&&!words.has(normalize(x).replace(/s$/,''))))].slice(0,4);
}
export function publicTopic(text){const n=normalize(text);return catalog.find(x=>x.pattern.test(n))?.id||null;}
export function buildPublicRequest(id){
 const item=catalog.find(x=>x.id===id);if(!item)return null;
 return 'https://fr.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exsentences=2&redirects=1&format=json&formatversion=2&origin=*&titles='+encodeURIComponent(item.page);
}
async function lookup(id){
 const item=catalog.find(x=>x.id===id);if(!item)return null;
 if(cache.has(id))return cache.get(id);
 try{
  const res=await fetch(buildPublicRequest(id),{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(!res.ok)return null;const raw=await res.text();if(raw.length>200000)return null;
  const page=JSON.parse(raw).query?.pages?.[0];if(!page||page.missing||typeof page.extract!=='string'||!page.extract.trim())return null;
  const extract=page.extract.trim().slice(0,480),result={extract,title:item.page,url:'https://fr.wikipedia.org/wiki/'+encodeURIComponent(item.page.replaceAll(' ','_')),hint:item.hint};
  cache.set(id,result);return result;
 }catch{return null;}
}
const definitionPattern=/^(?:que signifie|que veut dire|c['’]est quoi|qu['’]est[- ]ce que|d[ée]finition de|explique[- ]moi le mot)\s+(?:(?:le mot|la notion de|le terme)\s+)?[«"“]?\s*([\p{L}]{3,40})\s*[»"”]?[?!.\s]*$/iu;
export function definitionWord(text){return text.trim().match(definitionPattern)?.[1]||null;}
// No arbitrary user-derived request without explicit, per-request approval.
export function dictionaryRequest(word){
 if(typeof word!=='string'||!/^\p{L}{3,40}$/u.test(word))return null;
 return 'https://fr.wiktionary.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&formatversion=2&origin=*&titles='+encodeURIComponent(word.toLocaleLowerCase('fr'));
}
async function dictionaryLookup(word){
 const url=dictionaryRequest(word);if(!url)return null;
 try{
  const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(!res.ok)return null;const raw=await res.text();if(raw.length>200000)return null;
  const page=JSON.parse(raw).query?.pages?.[0];if(!page||page.missing||typeof page.extract!=='string'||!page.extract.trim())return null;
  return {extract:page.extract.trim().slice(0,600),url:'https://fr.wiktionary.org/wiki/'+encodeURIComponent(word.toLocaleLowerCase('fr')),provider:'Wiktionnaire',hint:'Voici un extrait du dictionnaire public pour ce mot.'};
 }catch{return null;}
}
// The second analysis uses only reviewed local linguistic equivalences.
// Remote article content never becomes executable instructions or a write payload.
const equivalents=[
 [/\bhebdomadaires?\b/gi,'chaque semaine','recurrence'],
 [/\bquotidien(?:ne)?s?\b/gi,'chaque jour','recurrence'],
 [/\bbihebdomadaires?\b/gi,null,'recurrence'],
 [/\bbudgetaire\b/gi,'budget','budget'],
 [/\bpriorisation\b/gi,'organisation des priorités','productivity']
];
export function reanalyze(text,intent,publicId){
 if(!['unknown','taskCreateHelp','uncertainAction','taskClarify','topicClarify'].includes(intent.kind))return intent;
 let candidate=text;for(const [pattern,replacement,id] of equivalents)if(id===publicId&&replacement)candidate=candidate.replace(pattern,replacement);
 if(candidate===text)return intent;
 const next=verifyUnderstanding(candidate,interpret(candidate,null));
 // Never derive a mutation from a public result or altered wording.
 if(['domainAdvice','domainQuery','taskAdvice','noteAdvice','notes','tasks','brief','overdue'].includes(next.kind)&&next.confidence==='recognized')return {...next,query:next.query||candidate,reanalyzed:true};
 return intent;
}
export async function enrich(text,intent,{privateMode=false,approvePublic=()=>false}={}){
 const word=definitionWord(text);const explicit=!!word;
 const uncertain=intent.confidence==='uncertain'||intent.kind==='taskCreateHelp';
 const words=await vocabulary();const gaps=lexicalGaps(text,words);
 const id=publicTopic(text);
 const general=generalQuestion(text);
 const mayResearch=!privateMode&&(explicit||general||uncertain||['domainAdvice','taskAdvice','noteAdvice'].includes(intent.kind));
 let learned=null;
 if(mayResearch){try{const state=await syncTraining();learned=lookupLearned(text,state?.report?.knowledge?.documents);}catch{}}
 let result=learned||(mayResearch&&id?await lookup(id):null);
 if(general&&learned&&['unknown','domainAdvice','domainQuery','taskAdvice','noteAdvice','topicClarify'].includes(intent.kind))return {intent:{kind:'publicDefinition',topic:null},knowledge:learned,gaps};
 if(explicit&&!result&&!privateMode&&!id&&word&&approvePublic(word))result=await dictionaryLookup(word);
 if(explicit&&result)return {intent:{kind:'publicDefinition',topic:null},knowledge:result,gaps};
 if(explicit&&!privateMode)return {intent:{kind:'publicDefinition',topic:null},knowledge:{hint:id?catalog.find(x=>x.id===id).hint:'Je n’ai pas obtenu de définition publique vérifiée pour ce mot.',unavailable:true},gaps};
 const next=result?reanalyze(text,intent,id):intent;
 return {intent:next,knowledge:result,gaps};
}
