
import {topics,validDocument} from './knowledge-catalog.js';
const DAY=86400000;
export function chooseTopic(previous,now=Date.now()){
 const docs=Array.isArray(previous?.documents)?previous.documents.filter(validDocument):[];
 const attempts=previous?.attempts||{};
 return topics.filter(t=>{const a=attempts[t.id];return !a||now-Date.parse(a.at)>=(a.ok?7*DAY:6*3600000);}).sort((a,b)=>Number(docs.some(d=>d.id===a.id))-Number(docs.some(d=>d.id===b.id))||((Date.parse(attempts[a.id]?.at)||0)-(Date.parse(attempts[b.id]?.at)||0)))[0]||null;
}
export function parsePage(raw,t,at){
 const p=raw?.query?.pages?.[0];if(!p||p.missing||p.ns!==0||p.pageprops?.disambiguation!==undefined||!Number.isSafeInteger(p.pageid)||!Number.isSafeInteger(p.lastrevid)||typeof p.extract!=='string')return null;
 const cleaned=p.extract.replace(/\s+/g,' ').trim();if(cleaned.length<80||cleaned.length>40000||/[<>]/.test(cleaned))return null;
 let extract=cleaned.slice(0,750);if(cleaned.length>750){const last=extract.lastIndexOf('. ');if(last>100)extract=extract.slice(0,last+1);else extract=extract.slice(0,extract.lastIndexOf(' '))+'…';}
 const d={id:t.id,domain:t.domain,title:t.title,pageid:p.pageid,revision:p.lastrevid,extract,fetchedAt:at,url:'https://fr.wikipedia.org/?curid='+p.pageid,revisionUrl:'https://fr.wikipedia.org/w/index.php?oldid='+p.lastrevid,license:'CC BY-SA 4.0'};
 return validDocument(d)?d:null;
}
export async function learnKnowledge(previous,fetcher=fetch,now=Date.now()){
 const documents=Array.isArray(previous?.documents)?previous.documents.filter(validDocument).filter(d=>Date.parse(d.fetchedAt)<=now):[];
 const attempts=Object.fromEntries(topics.flatMap(t=>{const a=previous?.attempts?.[t.id];return a&&Number.isFinite(Date.parse(a.at))&&typeof a.ok==='boolean'?[[t.id,{at:a.at,ok:a.ok}]]:[];}));
 const state={version:1,documents,attempts,last:previous?.last||null,planned:topics.length,updatedAt:new Date(now).toISOString()};
 const t=chooseTopic(state,now);if(!t)return state;
 const at=new Date(now).toISOString();let doc=null,error='unavailable';
 try{const url='https://fr.wikipedia.org/w/api.php?action=query&prop=extracts%7Cinfo%7Cpageprops&exintro=1&explaintext=1&exsentences=4&redirects=1&format=json&formatversion=2&titles='+encodeURIComponent(t.title);
 const res=await fetcher(url,{headers:{'User-Agent':'MonEspaceKnowledge/1.0 (public educational excerpts; low-frequency)',Accept:'application/json'},redirect:'error',...(typeof AbortSignal!=='undefined'?{signal:AbortSignal.timeout(5000)}:{})});
 if(!res.ok)error='http_'+res.status;else{const raw=await res.text();if(raw.length<=160000){doc=parsePage(JSON.parse(raw),t,at);error=doc?'':'invalid_source';}else error='oversize';}
 }catch{error='network';}
 attempts[t.id]={at,ok:!!doc};if(doc)state.documents=documents.filter(d=>d.id!==t.id).concat(doc);
 state.last={id:t.id,domain:t.domain,at,ok:!!doc,error};return state;
}
