// A dedicated capability, not a Supabase session: only task export and completion.
const base=Deno.env.get('SUPABASE_URL')||'',service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
const headers={apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
async function rest(path:string,method='GET',body?:unknown){
 const r=await fetch(base+'/rest/v1/'+path,{method,headers:{...headers,Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Database operation failed');return r.status===204?null:await r.json();
}
Deno.serve(async(req:Request)=>{
 if(!['GET','POST'].includes(req.method))return json({error:'method'},405);
 const token=req.headers.get('X-Reminders-Key')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return json({error:'unauthorized'},401);
 try{
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const keys=await rest('reminders_bridge_keys?select=user_id&token_hash=eq.'+hash+'&limit=1');
 const user=keys?.[0]?.user_id;if(!uuid.test(user||''))return json({error:'unauthorized'},401);
 if(req.method==='POST'){
 if(Number(req.headers.get('content-length')||0)>20000)return json({error:'size'},413);
 const raw=await req.text();if(raw.length>20000)return json({error:'size'},413);
 let b;try{b=JSON.parse(raw);}catch{return json({error:'invalid'},400);}
 if(!b||Object.keys(b).length!==1||!Array.isArray(b.completed_ids)||b.completed_ids.length>200||!b.completed_ids.every((id:unknown)=>typeof id==='string'&&uuid.test(id)))return json({error:'invalid'},400);
 const ids=[...new Set(b.completed_ids)];
 if(ids.length)await rest('personal_tasks?user_id=eq.'+user+'&skipped=eq.false&completed=eq.false&id=in.('+ids.join(',')+')','PATCH',{completed:true});
 }
 const rows=await rest('rpc/reminders_bridge_snapshot','POST',{p_user:user});
 if(!Array.isArray(rows))throw Error('Invalid snapshot');
 return json({version:1,timezone:'America/Toronto',tasks:rows.map(t=>({id:t.id,title:t.title,date:t.due_date,time:t.reminder_time?.slice(0,5)||'',priority:t.priority,completed:t.completed,skipped:t.skipped,marker:'MonEspace:'+t.id}))});
 }catch{return json({error:'unavailable'},503);}
});
