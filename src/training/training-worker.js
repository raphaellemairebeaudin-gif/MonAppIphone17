import {validationReport,domainExam} from './model.js?v=6.18';
self.onmessage=({data})=>{try{const {id,job,plan,domain}=data;const result=job==='validation'?validationReport(plan):job==='exam'?domainExam(domain,plan):null;if(!result)throw Error('Job inconnu');self.postMessage({id,result});}catch(e){self.postMessage({id:data.id,error:String(e.message||e)});}};
