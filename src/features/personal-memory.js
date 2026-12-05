import {data} from '../core/data.js';
import {normalize} from './intent.js';
// Derive preferences from original user messages only. No duplicate store.
export function extractPreferences(history){
 const result=new Map();
 for(const row of history){
  if(row.role!=='user')continue;
  const raw=row.content.trim();
  const m=raw.match(/^(?:je pr[ée]f[èe]re|j'aime mieux|ce qui est important pour moi c['’]est|ma priorit[ée] c['’]est|je tiens [àa]|je veux absolument garder)\s+(.{3,250})[.!]?$/i);
  if(!m||/[?;\n]/.test(m[1])||/\b(?:mot de passe|code secret|identifiant|carte bancaire)\b/i.test(m[1]))continue;
  const value=m[1].trim();result.set(normalize(value),value);
 }
 return [...result.values()].reverse().slice(0,12);
}
export async function readHistory(threadId=undefined){
 const rows=[];const filter=threadId===undefined?'':threadId===null?'&thread_id=is.null':'&thread_id=eq.'+encodeURIComponent(threadId);
 for(let offset=0;offset<2000;offset+=200){const batch=await data('agent_messages','?select=id,role,content,created_at&order=created_at.desc,id.desc&limit=200&offset='+offset+filter);rows.push(...batch);if(batch.length<200)break;}
 return rows.reverse();
}
export function preferenceContext(history,text){
 const n=normalize(text);const words=n.split(/\W+/).filter(w=>w.length>=4);
 return extractPreferences(history).filter(x=>words.some(w=>normalize(x).includes(w))).slice(0,3);
}
