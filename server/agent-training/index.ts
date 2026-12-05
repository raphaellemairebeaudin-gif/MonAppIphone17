import {lessons,validation} from './curriculum.js';
import {examplesFor,examRows,evaluateRows,train,validPlan,profileId,profiles,auditRows,safeImprovement} from './model.js';
import {fit,validNet,evaluateHybrid,corpus} from './neural.js';
import {advanceStudent} from './student.js';
import {dialogueReport} from './dialogue-exam.js';
import {learnKnowledge} from './knowledge-worker.js';
const url=Deno.env.get('SUPABASE_URL')!;
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
async function rest(path:string,method='GET',body?:unknown){const res=await fetch(url+'/rest/v1/'+path,{method,headers:{...headers,Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});if(!res.ok)throw Error('Database request failed');return await res.json();}

const ids=lessons.map(l=>l.id),domains=[...ids,'safety'];
const profileOrder=[4,6,5,7,2,3,12,13,14,15,8,9,10,11,0,1,...Array.from({length:112},(_,i)=>i+16)],searchTotal=64*profileOrder.length,engine='v3',neuralTotal=2048;
const count=(rows:any[])=>rows.filter(x=>x.ok).length;
function evaluate(plan:string[]){
 const model=train(examplesFor(plan));
 const rows=evaluateRows(domains.flatMap(id=>examRows(id)),model);
 const checks=evaluateRows(validation,model),audit=evaluateRows(auditRows,model);
 return {rows,checks,audit,all:[...rows,...checks,...audit],training:model.size};
}
function priority(result:any){return ids.slice().sort((a,b)=>{
 const misses=(id:string)=>result.all.filter((r:any)=>r.expected===id&&!r.ok).length;
 return misses(b)-misses(a);
});}
function summarize(result:any,explored:number,order:string[],plan:string[]){
 const {rows,checks,audit,training}=result;
 return {engine,explored,searchTotal,order,training,clean:profiles[profileId(plan)].clean,passed:count(rows),total:rows.length,validation:count(checks),validationTotal:checks.length,audit:count(audit),auditTotal:audit.length,safetyChecks:result.all.filter((r:any)=>r.expected===null&&r.ok).length,safetyTotal:result.all.filter((r:any)=>r.expected===null).length,focus:priority(result).filter(id=>result.all.some((r:any)=>r.expected===id&&!r.ok)).slice(0,3),domains:domains.map(id=>{const a=rows.filter((x:any)=>x.expected===(id==='safety'?null:id));return {id,label:lessons.find(x=>x.id===id)?.label||'Sécurité',passed:count(a),total:a.length};}),failures:rows.filter((x:any)=>!x.ok)};
}
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'method'},405);
 const token=req.headers.get('x-training-token')||'';
 if(!/^[a-f0-9]{64}$/.test(token))return json({error:'unauthorized'},401);
 try{
  if(await rest('rpc/agent_training_authorize','POST',{p_token:token})!==true)return json({error:'unauthorized'},401);
  const [state]=await rest('agent_training_status?id=eq.1&select=*');
  if(!state)return json({error:'state'},503);
  const started=performance.now();
  let plan=validPlan(state.plan),best=evaluate(plan),accepted=state.accepted;
  const old=state.report;
  const ongoing=old?.engine===engine&&Number.isInteger(old.explored)&&old.explored>=0&&old.explored<=searchTotal;
  const explored=ongoing?old.explored:0; // New 128-profile grid; old active plan is preserved.

  const order:string[]=ongoing&&Array.isArray(old.order)&&old.order.length===ids.length&&new Set(old.order).size===ids.length&&old.order.every((id:string)=>ids.includes(id))?old.order:priority(best);
  let candidate:any=null;
  let end=explored;
  const statLimit=Math.min(searchTotal,explored+16);
  for(let i=explored;i<statLimit;i++){
   if(i>explored&&performance.now()-started>350)break;
   end=i+1;
   const mask=Math.floor(i/profileOrder.length),profile=profileOrder[i%profileOrder.length];
   const trial=validPlan(order.filter((_,bit)=>Boolean(mask&(1<<bit))).concat(profile?['profile:'+profile]:[]));
   const result=evaluate(trial),promoted=safeImprovement(best.all,result.all);
   candidate={plan:trial,profile,passed:count(result.rows),total:result.rows.length,validation:count(result.checks),audit:count(result.audit),auditTotal:result.audit.length,promoted};
   if(promoted){plan=trial;best=result;accepted++;}
  }
  const report:any=summarize(best,end,order,plan);
  const previous=old?.neural;
  let active=validNet(previous?.active)?previous.active:null;
  let backup=validNet(previous?.backup)?previous.backup:null;
  let generation=Number.isInteger(previous?.generation)?previous.generation:0;
  let attempts=Number.isInteger(previous?.attempts)?previous.attempts:0;
  let neuralAccepted=Number.isInteger(previous?.accepted)?previous.accepted:0;
  // Statistical promotions must preserve the active hybrid's entire exam.
  if(active&&plan.join(',')!==validPlan(state.plan).join(',')&&!safeImprovement(evaluateHybrid(validPlan(state.plan),active),evaluateHybrid(plan,active))){
    plan=validPlan(state.plan);best=evaluate(plan);accepted=state.accepted;candidate={...candidate,promoted:false};Object.assign(report,summarize(best,end,order,plan));
  }
  let baseline=evaluateHybrid(plan,active),lastNeural:any=previous?.last||null;
  const initialAttempts=attempts;
  let neuralCount=0;
  while(attempts<neuralTotal&&neuralCount<8){
    if(neuralCount>0&&performance.now()-started>850)break;
    const seed=attempts+1,width=[8,12,16,20,24,32][seed%6],epochs=[5,8,12,16][Math.floor(seed/6)%4],rate=[.035,.06,.08,.12][Math.floor(seed/24)%4];
    const parent=seed%3===0&&active&&active.a.length===width?active:null;
    const net=fit(seed,epochs,width,rate,parent);attempts++;neuralCount++;
    for(const threshold of [.55,.65,.75,.85]){
      const trial={...net,threshold};const rows=evaluateHybrid(plan,trial);
      if(validNet(trial)&&safeImprovement(baseline,rows)){backup=active;active=trial;baseline=rows;generation++;neuralAccepted++;accepted++;}
      lastNeural={seed,threshold,width,epochs,rate,parent:!!parent,passed:count(rows),total:rows.length};
    }
  }
  report.neural={active,backup,generation,attempts,accepted:neuralAccepted,examples:corpus().length,passed:count(baseline),total:baseline.length,last:lastNeural,parameters:active?104*active.a.length+7:0,target:neuralTotal};
  report.passed=count(baseline.slice(0,40));report.validation=count(baseline.slice(40,58));report.audit=count(baseline.slice(58));report.safetyChecks=baseline.filter((r:any)=>r.expected===null&&r.ok).length;
  report.failures=baseline.slice(0,40).filter((r:any)=>!r.ok);
  report.domains=domains.map(id=>{const a=baseline.slice(0,40).filter((x:any)=>x.expected===(id==='safety'?null:id));return {id,label:lessons.find(x=>x.id===id)?.label||'Sécurité',passed:count(a),total:a.length};});
  report.batch={statistical:end-explored,neural:attempts-initialAttempts,statisticalMax:16,neuralMax:8,computeMs:Math.round(performance.now()-started)};
  report.knowledge=await learnKnowledge(old?.knowledge);
  report.dialogue=dialogueReport(report);
  report.student=advanceStudent(old?.student);
  const filter='agent_training_status?id=eq.1&cycles=eq.'+state.cycles+'&updated_at=eq.'+encodeURIComponent(state.updated_at);
  const result=await rest(filter,'PATCH',{plan,cursor:(end%64||64),cycles:state.cycles+1,accepted,report,last_candidate:candidate,updated_at:new Date().toISOString(),phase:end===searchTotal&&attempts>=neuralTotal?'complete':'waiting'});
  return json({updated:result.length===1,explored:end,searchTotal,passed:report.passed,total:report.total});
 }catch{return json({error:'training unavailable'},503);}
});
