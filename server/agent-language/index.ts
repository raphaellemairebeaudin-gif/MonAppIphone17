import {validateInput,selectDocs,buildMessages,readReply} from './gateway.js';
const url=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',anon=Deno.env.get('SUPABASE_ANON_KEY')||'';
const origin='https://raphaellemairebeaudin-gif.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const json=(obj:unknown,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...cors,'Content-Type':'application/json'}});
function settings(){
 const provider=Deno.env.get('AGENT_LLM_PROVIDER')||'';
 const owner=Deno.env.get('AGENT_LLM_OWNER')||'';
 const model=Deno.env.get('AGENT_LLM_MODEL')||(provider==='openai'?'gpt-4.1-mini':'');
 const key=Deno.env.get('AGENT_LLM_KEY')||'';
 const endpoint=provider==='openai'?'https://api.openai.com/v1/chat/completions':provider==='huggingface'?'https://router.huggingface.co/v1/chat/completions':'';
 return {provider,owner,model,key,endpoint,configured:!!(endpoint&&key&&model&&/^[0-9a-f-]{36}$/i.test(owner))};
}
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'method'},405);
 const requestOrigin=req.headers.get('origin');if(requestOrigin&&requestOrigin!==origin)return json({error:'origin'},403);
 const auth=req.headers.get('Authorization')||'';
 if(!/^Bearer [A-Za-z0-9_.-]{30,5000}$/.test(auth))return json({error:'unauthorized'},401);
 try{
  const verified=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,Authorization:auth},signal:AbortSignal.timeout(5000)});
  if(!verified.ok)return json({error:'unauthorized'},401);
  const user=await verified.json(),cfg=settings();
  if(!user?.id||user.role!=='authenticated')return json({error:'unauthorized'},401);
  if(!cfg.configured)return json({configured:false,error:'not_configured'},503);
  if(user.id!==cfg.owner)return json({error:'forbidden'},403);
  if(Number(req.headers.get('content-length')||0)>24000)return json({error:'size'},413);
  const raw=await req.text();if(raw.length>24000)return json({error:'size'},413);
  let body;try{body=JSON.parse(raw);}catch{return json({error:'invalid'},400);}
  if(body?.mode==='status')return json({configured:true,provider:cfg.provider,model:cfg.model});
  const input=validateInput(body);if(!input)return json({error:'invalid'},400);
  const sh={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
  const quota=await fetch(url+'/rest/v1/rpc/agent_llm_take_quota',{method:'POST',headers:sh,body:JSON.stringify({p_user:user.id}),signal:AbortSignal.timeout(5000)});
  if(!quota.ok)return json({error:'quota_unavailable'},503);
  if(await quota.json()!==true)return json({error:'daily_limit'},429);
  let docs=[];try{const res=await fetch(url+'/rest/v1/agent_training_status?id=eq.1&select=report',{headers:sh,signal:AbortSignal.timeout(5000)});if(res.ok){const [row]=await res.json();docs=selectDocs(input.text,input.history,row?.report?.knowledge?.documents);}}catch{}
  const payload={model:cfg.model,messages:buildMessages(input,docs),temperature:.5,stream:false,...(cfg.provider==='openai'?{max_completion_tokens:700,store:false}:{max_tokens:700})};
  const result=await fetch(cfg.endpoint,{method:'POST',headers:{Authorization:'Bearer '+cfg.key,'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(23000)});
  if(!result.ok)return json({error:'provider_unavailable'},502);
  const content=await result.text();if(content.length>100000)return json({error:'provider_response'},502);
  const reply=readReply(JSON.parse(content),docs);return reply?json({reply,provider:cfg.provider,model:cfg.model}):json({error:'provider_response'},502);
 }catch{return json({error:'unavailable'},503);}
});
