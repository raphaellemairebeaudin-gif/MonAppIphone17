import {sessionIdentity} from '../core/auth.js';
import {sensitive} from './agent-contract.js?v=9.46';
const key=uid=>'mon-espace.neural-examples.v1:'+uid;
const allowed=new Set(['create_task','create_note','create_goal','create_budget','read:tasks','read:notes','read:goals','read:budget']);
function read(uid){try{const a=JSON.parse(localStorage.getItem(key(uid))||'[]');return Array.isArray(a)?a.filter(x=>allowed.has(x?.skill)&&typeof x.request==='string'&&x.request.length<=400&&x.answer&&typeof x.answer==='object'&&JSON.stringify(x.answer).length<=650).slice(-96):[];}catch{return [];}}
function record(text,skill,answer,uid,images){try{if(!uid||sessionIdentity()?.uid!==uid||images?.length||!allowed.has(skill)||typeof text!=='string'||text.length>400||!text.trim()||sensitive.test(text))return;
 const json=JSON.stringify(answer);if(json.length>650||sensitive.test(json))return;
 const all=read(uid).filter(x=>x.request!==text);all.push({skill,request:text,answer});const same=all.filter(x=>x.skill===skill);if(same.length>16)all.splice(all.indexOf(same[0]),1);localStorage.setItem(key(uid),JSON.stringify(all.slice(-96)));
}catch{}}
export function recordAction(text,a,uid,images){if(!a?.payload)return;let args=a.payload;if(a.name==='create_task'){const {recurrence,...p}=args;args={...p,reminder_time:p.reminder_time||'',...(recurrence||{})};}else if(a.name==='create_goal'){const {tracking_mode,tracking_start,...p}=args;args={...p,due_date:p.due_date||''};}else if(a.name==='create_budget'){args={items:args.map(({domain,...p})=>p)};}
 record(text,a.name,{kind:'action',name:a.name,args},uid,images);}
export function recordRead(text,a,uid,images){if(a?.domain)record(text,'read:'+a.domain,{kind:'read',args:a},uid,images);}
export function examples(uid){return read(uid).map(({request,answer})=>({request,answer}));}
export function readySkills(uid){const counts={};for(const x of read(uid))counts[x.skill]=(counts[x.skill]||0)+1;return Object.keys(counts).filter(k=>counts[k]>=2);}
export function clearNeuralLearning(){const uid=sessionIdentity()?.uid;if(uid)try{localStorage.removeItem(key(uid));}catch{}}
