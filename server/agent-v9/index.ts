import {tools,validateInput,validateAction,validateRead,validQuery,parseCalls,system} from './contract.js';
const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
const origin='https://raphaellemairebeaudin-gif.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const json=(x:unknown,status=200)=>new Response(JSON.stringify(x),{status,headers:{...cors,'Content-Type':'application/json'}});
function cfg(){const provider=Deno.env.get('AGENT_LLM_PROVIDER')||'',owner=Deno.env.get('AGENT_LLM_OWNER')||'',key=Deno.env.get('AGENT_LLM_KEY')||'',model=Deno.env.get('AGENT_LLM_MODEL')||'';const endpoint=provider==='openai'?'https://api.openai.com/v1/chat/completions':provider==='huggingface'?'https://router.huggingface.co/v1/chat/completions':'';return {provider,owner,key,model,endpoint,configured:!!(key&&model&&endpoint&&/^[0-9a-f-]{36}$/i.test(owner)),search:!!Deno.env.get('AGENT_SEARCH_KEY')};}
async function search(q:string){const key=Deno.env.get('AGENT_SEARCH_KEY');if(!key)return {error:'Recherche Web non configurée'};if(!validQuery(q))return {error:'Requête non autorisée'};const r=await fetch('https://api.search.brave.com/res/v1/web/search?q='+encodeURIComponent(q)+'&count=5&search_lang=fr&country=CA',{headers:{Accept:'application/json','X-Subscription-Token':key},redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)return {error:'Recherche indisponible'};const j=await r.json();return {results:(j.web?.results||[]).slice(0,5).filter((x:any)=>typeof x.url==='string'&&/^https?:\/\//.test(x.url)).map((x:any)=>({title:String(x.title||'').slice(0,250),url:x.url.slice(0,1200),description:String(x.description||'').slice(0,700)}))};}
Deno.serve(async(req:Request)=>{
if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
if(req.method!=='POST')return json({error:'method'},405);const o=req.headers.get('origin');if(o&&o!==origin)return json({error:'origin'},403);
const auth=req.headers.get('Authorization')||'';if(!/^Bearer [A-Za-z0-9_.-]{30,5000}$/.test(auth))return json({error:'unauthorized'},401);
try{const v=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});if(!v.ok)return json({error:'unauthorized'},401);const user=await v.json(),c=cfg();if(!user?.id||user.role!=='authenticated')return json({error:'unauthorized'},401);
if(Number(req.headers.get('content-length')||0)>50000)return json({error:'size'},413);const raw=await req.text();if(raw.length>50000)return json({error:'size'},413);let b;try{b=JSON.parse(raw);}catch{return json({error:'invalid'},400);}
if(b?.mode==='status')return json({configured:c.configured&&user.id===c.owner,provider:c.configured&&user.id===c.owner?c.provider:null,model:c.configured&&user.id===c.owner?c.model:null,search:c.search,version:9});
if(!c.configured)return json({error:'not_configured'},503);if(user.id!==c.owner)return json({error:'forbidden'},403);
const input=validateInput(b);if(!input)return json({error:'invalid'},400);
const sh={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
const quota=async()=>{const r=await fetch(url+'/rest/v1/rpc/agent_llm_take_quota',{method:'POST',headers:sh,body:JSON.stringify({p_user:user.id}),signal:AbortSignal.timeout(5000)});return r.ok&&await r.json()===true;};
const now=new Date(),tz='America/Toronto',clock={iso:now.toISOString(),local:new Intl.DateTimeFormat('fr-CA',{timeZone:tz,dateStyle:'full',timeStyle:'short'}).format(now),timezone:tz};
const messages:any[]=[{role:'system',content:system+'\nHorloge serveur : '+JSON.stringify(clock)},...input.history,{role:'user',content:input.text}];
const proposals:any[]=[],reads:any[]=[],sources:any[]=[];let searched=false;
for(let round=0;round<3;round++){
if(!await quota())return json({error:'daily_limit'},429);
const r=await fetch(c.endpoint,{method:'POST',headers:{Authorization:'Bearer '+c.key,'Content-Type':'application/json'},body:JSON.stringify({model:c.model,messages,tools,tool_choice:'auto',temperature:.3,stream:false,...(c.provider==='openai'?{max_completion_tokens:1400,store:false}:{max_tokens:1400})}),redirect:'error',signal:AbortSignal.timeout(23000)});
if(!r.ok)return json({error:'provider_unavailable'},502);const raw=await r.text();if(raw.length>150000)return json({error:'provider_response'},502);const m=JSON.parse(raw)?.choices?.[0]?.message;if(!m)return json({error:'provider_response'},502);
const calls=parseCalls(m);if(!calls.length){if(Array.isArray(m.tool_calls)&&m.tool_calls.length)return json({error:'provider_response'},502);return json({reply:typeof m.content==='string'&&m.content.trim()?m.content.trim().slice(0,6500):'Je n’ai pas reçu de réponse exploitable.',proposals,reads,sources,model:c.model});}
if(calls.some(x=>!x.id)||new Set(calls.map(x=>x.id)).size!==calls.length)return json({error:'provider_response'},502);
messages.push({role:'assistant',content:typeof m.content==='string'?m.content:null,tool_calls:m.tool_calls});
for(const call of calls){let result:any={error:'Outil indisponible ou arguments invalides'};if(call.name==='get_clock')result=clock;else if(call.name==='search_web'&&!searched&&validQuery(call.args?.query)){searched=true;try{result=await search(call.args.query);if(Array.isArray(result.results))sources.push(...result.results);}catch{result={error:'Recherche indisponible'};}}else if(call.name==='read_app'){const a=validateRead(call.args);if(a&&reads.length<1){reads.push(a);result={status:'lecture à confirmer, aucune donnée lue'};}}else{const a=validateAction(call.name,call.args);if(a&&proposals.length<6){proposals.push(a);result={status:'proposition préparée, non exécutée'};}}messages.push({role:'tool',tool_call_id:call.id,content:JSON.stringify(result)});}
if(proposals.length||reads.length)return json({reply:'Voici ce que je propose. Vérifie les détails avant de confirmer.',proposals,reads,sources,model:c.model});
}
return json({reply:'Je n’ai pas pu terminer dans la limite autorisée. Peux-tu préciser la demande ?',proposals,reads,sources,model:c.model});
}catch{return json({error:'unavailable'},503);}
});