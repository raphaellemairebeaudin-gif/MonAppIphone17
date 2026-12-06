import {validateAction,sensitive} from './agent-contract.js?v=9.46';
import {sessionIdentity} from '../core/auth.js';
function localDate(value,now=new Date()){
 if(/^\d{4}-\d{2}-\d{2}$/.test(value))return value;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('fr-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).filter(x=>['year','month','day'].includes(x.type)).map(x=>[x.type,x.value]));
 const d=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
 if(/^demain$/i.test(value))d.setUTCDate(d.getUTCDate()+1);
 return d.toISOString().slice(0,10);
}
function matchRequest(text,now=new Date()){
 const t=String(text||'').trim(),multi=/(?:\b(?:et|puis|ensuite)\s+(?:cr[ée]e|ajoute|supprime|modifie|envoie|efface|planifie|recherche|cherche|analyse|appelle|enregistre)\b)/i;
 const n=t.match(/^(?:cr[ée]e(?:r)?|ajoute(?:r)?|[ée]cris|enregistre(?:r)?|peux[- ]tu (?:cr[ée]er|ajouter|[ée]crire|enregistrer)|je veux (?:cr[ée]er|ajouter|[ée]crire|enregistrer)|j['’]aimerais (?:cr[ée]er|ajouter|[ée]crire|enregistrer)) (?:moi )?une note\s+(?:(?:intitul[ée]e|appel[ée]e|nomm[ée]e)\s+)?(?:[«"“]([^»"”\n]{1,200})[»"”]|([^:\n«"“»”]{1,200}?))\s*(?:,?\s+(?:avec (?:le texte|le contenu)(?: suivant)?|contenant|qui contient)\s*:?\s*|:\s*)([\s\S]+)$/i);
 if(n){const title=(n[1]||n[2]).trim();let body=n[3].trim();if(!title||(!n[1]&&(/^(?:avec|[àa] partir|sur|pour|en|qui|de|du|des|concernant)\b/i.test(title)||multi.test(title))))return null;if((body.startsWith('«')&&body.endsWith('»'))||(body.startsWith('"')&&body.endsWith('"'))||(body.startsWith('“')&&body.endsWith('”')))body=body.slice(1,-1);return {rule:'note_literal',name:'create_note',args:{title,body}};}
 const m=t.match(/^(?:cr[ée]e(?:r)?|ajoute(?:r)?|planifie(?:r)?|peux[- ]tu (?:cr[ée]er|ajouter|planifier)|je veux (?:cr[ée]er|ajouter|planifier)|j['’]aimerais (?:cr[ée]er|ajouter|planifier)) (?:moi )?(?:une t[âa]che|[àa] mes t[âa]ches)\s+(?:(?:intitul[ée]e|appel[ée]e|nomm[ée]e)\s+)?(?:[«"“]([^»"”\n]{1,300})[»"”]|([^«"“»”\n]{1,300}?))\s+(?:(?:pour le|pour|le)\s+)?(aujourd['’]hui|demain|\d{4}-\d{2}-\d{2})(?:\s+[àa]\s+([01]?\d|2[0-3])(?:[:hH]([0-5]\d)?)?)?(?:\s+(tous les jours|chaque jour|toutes les semaines|chaque semaine|tous les \d{1,3} jours))?(?:\s+(?:en )?priorit[ée] haute)?[.!]?$/i);
 if(m){const title=(m[1]||m[2]).trim();if(!title||(!m[1]&&(multi.test(title)||/\b(?:aujourd['’]hui|demain|\d{4}-\d{2}-\d{2}|tous les jours|chaque jour|toutes les semaines|chaque semaine)\b/i.test(title))))return null;const repeat=m[6]?.toLowerCase(),interval=repeat?(repeat.includes('semaine')?7:repeat.match(/\d+/)?Number(repeat.match(/\d+/)[0]):1):null;
 return {rule:interval===null?'task_single':'task_repeat',name:'create_task',args:{title,due_date:localDate(m[3],now),priority:/priorit[ée] haute[.!]?$/i.test(t)?'high':'normal',reminder_time:m[4]?m[4].padStart(2,'0')+':'+(m[5]||'00'):'',...(interval===null?{}:{repeat_days:interval})}};}
 return null;
}
const key=uid=>'mon-espace.learned-skills.v1:'+uid;
const names=['note_literal','task_single','task_repeat'];
const blank=()=>({skills:{},localSuccesses:0});
function load(uid){try{const v=JSON.parse(localStorage.getItem(key(uid))||'null');if(!v||typeof v.skills!=='object'||!v.skills)return blank();const skills={};for(const n of names){const e=v.skills[n];if(e&&[1,2].includes(e.count))skills[n]={count:e.count,...(e.count===1&&typeof e.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(e.fingerprint)?{fingerprint:e.fingerprint}:{})};}return {skills,localSuccesses:Number.isSafeInteger(v.localSuccesses)&&v.localSuccesses>=0?v.localSuccesses:0};}catch{return blank();}}
function save(uid,v){try{localStorage.setItem(key(uid),JSON.stringify(v));}catch{}}
function current(){return sessionIdentity()?.uid||null;}
function candidate(text,images){if(images?.length||sensitive.test(text))return null;const m=matchRequest(text);if(!m)return null;const a=validateAction(m.name,m.args);return a?{rule:m.rule,action:a}:null;}
export function localResult(text,images,allowUntrained=false){const uid=current(),c=candidate(text,images);if(!uid||!c||(!allowUntrained&&load(uid).skills[c.rule]?.count!==2))return null;return {local:true,reply:'Je peux traiter cette demande moi-même, sans appeler le modèle externe.',proposals:[c.action],reads:[],sources:[]};}
export async function observeSuccess(text,images,action,uid,isLocal){try{if(!uid||current()!==uid)return;const c=candidate(text,images);if(!c||JSON.stringify(c.action)!==JSON.stringify(action))return;const v=load(uid);if(isLocal){if(v.skills[c.rule]?.count===2){v.localSuccesses++;save(uid,v);}return;}
const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(action)));
const fingerprint=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
if(current()!==uid)return;const fresh=load(uid),previous=fresh.skills[c.rule];if(previous?.count===2||previous?.fingerprint===fingerprint)return;fresh.skills[c.rule]=previous?.count===1?{count:2}:{count:1,fingerprint};save(uid,fresh);
}catch{/* Learning never interrupts a successful write. */}}
export function learningStats(){const uid=current(),v=uid?load(uid):blank();return {mastered:names.filter(n=>v.skills[n]?.count===2).length,learning:names.filter(n=>v.skills[n]?.count===1).length,localSuccesses:v.localSuccesses,total:names.length};}
export function clearLearning(){const uid=current();if(uid)try{localStorage.removeItem(key(uid));}catch{}}
