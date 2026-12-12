import {examples} from './neural-memory.js?v=10.27';
import {curriculum} from './neural-curriculum.js?v=9.57';
import {sessionIdentity} from '../core/auth.js';
let worker=null,owner='',pending=null,seq=0,failedUntil=0;
export function closeSemantic(){if(pending){clearTimeout(pending.timer);pending.resolve([]);pending=null;}worker?.terminate();worker=null;owner='';}
document.addEventListener('visibilitychange',()=>{if(document.hidden)closeSemantic();});window.addEventListener('pagehide',closeSemantic);
export async function retrieveExamples(text,uid,{active=()=>true,progress=()=>{}}={}){
 if(!uid||uid!==sessionIdentity()?.uid||!active()||document.hidden||Date.now()<failedUntil)return [];
 if(owner&&owner!==uid)closeSemantic();if(pending)return [];
 // Include a balanced small replay set; curriculum examples are never exam questions.
 const personal=examples(uid).slice(-60), pool=[...curriculum,...personal];
 if(!worker){try{worker=new Worker(new URL('./semantic-worker.js?v=9.57',import.meta.url),{type:'module'});owner=uid;}catch{return [];}}
 try{progress('Je retrouve des exemples de compréhension…');const ranked=await new Promise(resolve=>{const id=++seq;const timer=setTimeout(()=>{failedUntil=Date.now()+300000;closeSemantic();},45000);pending={id,timer,resolve};worker.onmessage=e=>{const m=e.data;if(m?.id!==id||pending?.id!==id)return;clearTimeout(timer);pending=null;resolve(m.error?[]:Array.isArray(m.ranked)?m.ranked:[]);};worker.onerror=()=>{failedUntil=Date.now()+300000;closeSemantic();};worker.postMessage({type:'rank',id,query:text,examples:pool.map(x=>({request:x.request}))});});
 if(!active()||sessionIdentity()?.uid!==uid)return [];
 return ranked.filter(x=>Number.isInteger(x.i)&&pool[x.i]&&Number.isFinite(x.score)&&x.score>=.68).slice(0,2).map(x=>({...pool[x.i],referenceDate:pool[x.i].at?.slice(0,10)||'2030-01-07'}));
 }catch{return [];}
 finally{closeSemantic();}
}
