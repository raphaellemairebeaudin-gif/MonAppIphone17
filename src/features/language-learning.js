// Incremental supervised intent learner: only confirmed, successful read-only actions.
import {sessionIdentity} from '../core/auth.js';
import {sensitive,needsWeb} from './agent-contract.js?v=9.46';
const domains=['tasks','notes','goals','budget'];
const key=uid=>'mon-espace.language-read.v1:'+uid;
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const forbidden=/\b(?:ajout\w*|creer|cree|supprim\w*|effac\w*|modifi\w*|enregistr\w*|coch\w*|decoch\w*|paie\w*|achete\w*|transfert|envoie\w*|annul\w*|sans|jamais|pas|ne|aucun|aujourd hui|demain|hier|semaine|mois|annee|retard|termine\w*|restant\w*|seulement|sauf|compar\w*|puis|ensuite|et aussi)\b/;
const cue=/\b(?:mes|mon|ma|moi|j ai|je)\b/;
const query=/\b(?:montre\w*|affich\w*|consult\w*|list\w*|donne\w*|voir|savoir|quel\w*|combien|dire|retrouv\w*|presente\w*|regard\w*|qu est ce que)\b/;
const stop=new Set(['le','la','les','un','une','de','du','des','a','au','aux','je','tu','me','moi','mes','mon','ma','est','ce','que','qu','qui','s','il','te','stp','svp','merci','peux','pourrais','voudrais','veux','veut','aimerais']);
function eligible(text){const t=normalize(text);return t.length>=8&&t.length<=180&&!/\d/.test(t)&&!sensitive.test(text)&&!needsWeb(text)&&!forbidden.test(t)&&cue.test(t)&&(query.test(t)||/^(?:mes|mon|ma) [a-z]+$/.test(t));}
async function features(text){const words=normalize(text).split(' ').filter(w=>w.length>=2&&!stop.has(w));if(words.length<1||words.length>25)return [];
const raw=[...new Set([...words.map(w=>'w:'+w),...words.slice(0,-1).map((w,i)=>'b:'+w+' '+words[i+1]),...words.filter(w=>w.length>=5).map(w=>'p:'+w.slice(0,4))])].slice(0,72);
return (await Promise.all(raw.map(async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))).slice(0,12),x=>x.toString(16).padStart(2,'0')).join('')))).sort();}
function load(uid){try{const a=JSON.parse(localStorage.getItem(key(uid))||'[]');return Array.isArray(a)?a.filter(x=>domains.includes(x?.domain)&&Array.isArray(x?.f)&&x.f.length>0&&x.f.length<=72&&x.f.every(y=>typeof y==='string'&&/^[a-f0-9]{24}$/.test(y))).slice(-80):[];}catch{return [];}}
function similarity(a,b){const set=new Set(b);let shared=0;for(const x of a)if(set.has(x))shared++;return shared/Math.sqrt(a.length*b.length);}
export async function observeRead(text,read,images,uid){try{if(!uid||sessionIdentity()?.uid!==uid||images?.length||!domains.includes(read?.domain)||read.filter||!eligible(text))return;const f=await features(text);if(!f.length||sessionIdentity()?.uid!==uid)return;let all=load(uid);const signature=f.join(',');if(all.some(x=>x.domain===read.domain&&x.f.join(',')===signature))return;all=all.filter(x=>x.f.join(',')!==signature);const same=all.filter(x=>x.domain===read.domain);if(same.length>=20)all.splice(all.indexOf(same[0]),1);all.push({domain:read.domain,f});localStorage.setItem(key(uid),JSON.stringify(all));}catch{}}
export async function learnedRead(text,images){try{const uid=sessionIdentity()?.uid;if(!uid||images?.length||!eligible(text))return null;const f=await features(text);if(!f.length||sessionIdentity()?.uid!==uid)return null;const all=load(uid),scores=domains.map(domain=>{const values=all.filter(x=>x.domain===domain).map(x=>similarity(f,x.f)).sort((a,b)=>b-a);return {domain,n:values.length,first:values[0]||0,second:values[1]||0};}).sort((a,b)=>b.first-a.first);const [best,next]=scores;
// Exact repeated formulation needs two distinct confirmed examples for this domain.
// A novel formulation needs strong agreement from two examples and a margin over other domains.
if(best.n<2||best.first-next.first<.25||!(best.first>.999||best.first>=.84&&best.second>=.62))return null;
return {domain:best.domain,filter:''};}catch{return null;}}
export function clearLanguageLearning(){const uid=sessionIdentity()?.uid;if(uid)try{localStorage.removeItem(key(uid));}catch{}}
