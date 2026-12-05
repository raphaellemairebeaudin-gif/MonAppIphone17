import {lessons} from './curriculum.js';
import {examplesFor,validationReport,domainExam,canPromote,train,predict} from './model.js';
const url=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function rest(path:string,method='GET',body?:unknown){const res=await fetch(url+'/rest/v1/'+path,{method,headers:{...headers,Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});if(!res.ok)throw Error('Database request failed');return await res.json();}
const ids=lessons.map(l=>l.id),domains=[...ids,'safety'];
const count=(rows:any[])=>rows.filter(x=>x.ok).length;
const exam=(plan:string[])=>domains.flatMap(id=>domainExam(id,plan));
function summarize(plan:string[],rows:any[],validation:any[]){
 return {training:examplesFor(plan).length,passed:count(rows),total:rows.length,validation:count(validation),validationTotal:validation.length,domains:domains.map(id=>{const a=rows.filter(x=>x.expected===(id==='safety'?null:id));return {id,label:lessons.find(x=>x.id===id)?.label||'Sécurité',passed:count(a),total:a.length};}),failures:rows.filter(x=>!x.ok)};
}
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'method'},405);
 const token=req.headers.get('x-training-token')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return json({error:'unauthorized'},401);
 try{
  if(await rest('rpc/agent_training_authorize','POST',{p_token:token})!==true)return json({error:'unauthorized'},401);
  const [state]=await rest('agent_training_status?id=eq.1&select=*');
  if(!state)return json({error:'state'},503);
  if(state.cursor>=64)return json({complete:true});
  let plan=state.plan.filter((x:string)=>ids.includes(x)),baseV=validationReport(plan),baseE=exam(plan),accepted=state.accepted;
  let candidate:any=null;
  const end=Math.min(64,state.cursor+2);
  for(let i=state.cursor;i<end;i++){
   const trial=ids.filter((_,bit)=>Boolean(i&(1<<bit)));
   const v=validationReport(trial),e=exam(trial);
   const promoted=canPromote(baseV,v)&&canPromote(baseE,e);
   candidate={plan:trial,passed:count(e),total:e.length,validation:count(v),promoted};
   if(promoted){plan=trial;baseV=v;baseE=e;accepted++;}
  }
  const report=summarize(plan,baseE,baseV);
  const result=await rest('agent_training_status?id=eq.1&cursor=eq.'+state.cursor,'PATCH',{plan,cursor:end,cycles:state.cycles+1,accepted,report,last_candidate:candidate,updated_at:new Date().toISOString(),phase:end===64?'complete':'waiting'});
  return json({updated:result.length===1,cursor:end,passed:report.passed,total:report.total});
 }catch{return json({error:'training unavailable'},503);}
});
