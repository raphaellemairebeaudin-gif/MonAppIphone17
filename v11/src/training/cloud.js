import {data} from '../core/data.js?v=6.19';
import {installPlan,getPlan} from './model.js?v=7.4';
import {validNet,hybrid} from './neural.js?v=7.4';
import {train,examplesFor} from './model.js?v=7.4';
let activeNet=null,base=null;
export function predictActive(text){return base?hybrid(text,base,activeNet):null;}
let last=null,pending=null,checked=0;
export async function syncTraining(force=false){
 if(pending)return pending;
 if(!force&&last&&Date.now()-checked<60000)return last;
 pending=(async()=>{const [row]=await data('agent_training_status','?id=eq.1&select=updated_at,plan,cursor,cycles,accepted,report,last_candidate,phase');if(!row||!Array.isArray(row.plan)||!Number.isInteger(row.cursor)||row.cursor<0||row.cursor>64||['v2','v3'].includes(row.report?.engine)&&(!Number.isInteger(row.report.explored)||row.report.explored<0||row.report.explored>row.report.searchTotal||row.report.searchTotal!==(row.report.engine==='v3'?8192:1024)))throw Error('Résultats indisponibles');
 const plan=row.plan.slice().sort();if(JSON.stringify(plan)!==JSON.stringify(getPlan().slice().sort()))installPlan(plan);
 if(!base||JSON.stringify(last?.plan)!==JSON.stringify(row.plan))base=train(examplesFor(row.plan));
 if(row.report?.neural){const net=row.report.neural.active; if(net===null||validNet(net))activeNet=net;}
 last=row;checked=Date.now();return row;})();
 try{return await pending;}finally{pending=null;}
}
