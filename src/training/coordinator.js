import {lessons} from './curriculum.js?v=6.18';
import {validationReport,domainExam,canPromote,examplesFor,installPlan,getPlan} from './model.js?v=6.18';
const ids=lessons.map(x=>x.id),key='mon-espace.training.6.18';
export function restoreTraining(){
 try{const value=JSON.parse(localStorage.getItem(key)||'null');if(value?.version===1&&Array.isArray(value.plan)){const plan=value.plan.filter(x=>ids.includes(x));installPlan(plan);return value.report||null;}}catch{}return null;
}
export function saveTraining(report,plan){try{localStorage.setItem(key,JSON.stringify({version:1,plan,report}));return true;}catch{return false;}}
export function createPool(size=2){
 const workers=[];let serial=0,parallel=false,closed=false;
 try{if(typeof Worker!=='undefined'){for(let i=0;i<size;i++)workers.push(new Worker(new URL('./training-worker.js?v=6.18',import.meta.url),{type:'module'}));parallel=workers.length>1;}}catch{for(const w of workers)w.terminate();workers.length=0;}
 async function run(job,plan,domain,index){
  if(closed)throw Error('Entraînement arrêté');
  const w=workers[index];if(!w){await new Promise(resolve=>setTimeout(resolve,0));if(closed)throw Error('Entraînement arrêté');return job==='validation'?validationReport(plan):domainExam(domain,plan);}
  return new Promise((resolve,reject)=>{const id=++serial;let timer;const cleanup=()=>{clearTimeout(timer);w.removeEventListener('message',message);w.removeEventListener('error',error);};const error=()=>{cleanup();reject(Error('Worker indisponible'));};const message=e=>{if(e.data.id!==id)return;cleanup();e.data.error?reject(Error(e.data.error)):resolve(e.data.result);};w.addEventListener('message',message);w.addEventListener('error',error);timer=setTimeout(error,10000);w.postMessage({id,job,plan,domain});});
 }
 return {get parallel(){return parallel;},async batch(jobs){const out=new Array(jobs.length);let next=0;await Promise.all(Array.from({length:Math.max(1,workers.length)},(_,index)=>(async()=>{while(next<jobs.length){const i=next++,j=jobs[i];out[i]=await run(j.job,j.plan,j.domain,index);}})()));return out;},close(){closed=true;for(const w of workers)w.terminate();}};
}
const tally=rows=>rows.filter(x=>x.ok).length;
export async function trainCycle({pool,onProgress=()=>{},cancelled=()=>false}){
 const initial=getPlan(),domains=[...ids,'safety'];
 const [base]=await pool.batch([{job:'validation',plan:initial}]);if(cancelled())throw Error('Arrêt');
 // Allocation driven by independent validation, not by the final exam.
 const weakness=ids.map(id=>({id,miss:base.filter(x=>x.expected===id&&!x.ok).length})).sort((a,b)=>b.miss-a.miss);
 const focus=weakness.filter(x=>x.miss>0&&!initial.includes(x.id)).map(x=>x.id);
 const candidates=[...focus.map(id=>[...initial,id]),[...new Set([...initial,...focus])]].filter(p=>p.length>initial.length);
 const unique=[...new Map(candidates.map(p=>[p.slice().sort().join(','),p])).values()];
 onProgress('Entraînement ciblé : '+(focus.length?focus.join(', '):'aucune faiblesse supplémentaire détectée'));
 const validation=await pool.batch(unique.map(plan=>({job:'validation',plan})));if(cancelled())throw Error('Arrêt');
 let selected=initial,best=base;
 for(let i=0;i<unique.length;i++)if(canPromote(base,validation[i])&&tally(validation[i])>tally(best)){selected=unique[i];best=validation[i];}
 onProgress('Examens indépendants par discipline');
 const jobs=domains.flatMap(domain=>[{job:'exam',plan:initial,domain},{job:'exam',plan:selected,domain}]);
 const exams=await pool.batch(jobs);if(cancelled())throw Error('Arrêt');
 const before=exams.filter((_,i)=>i%2===0).flat(),after=exams.filter((_,i)=>i%2===1).flat();
 const promoted=selected!==initial&&canPromote(before,after);const final=promoted?after:before,plan=promoted?selected:initial;
 if(promoted)installPlan(plan);
 const report={date:new Date().toISOString(),parallel:pool.parallel,promoted,focus,candidates:unique.length,training:examplesFor(plan).length,passed:tally(final),total:final.length,baseline:tally(before),candidate:tally(after),validation:tally(promoted?best:base),validationTotal:base.length,domains:domains.map(id=>{const rows=final.filter(x=>x.expected===(id==='safety'?null:id));return {id,label:lessons.find(x=>x.id===id)?.label||'Sécurité',passed:tally(rows),total:rows.length};}),failures:final.filter(x=>!x.ok)};
 return {report,plan};
}
