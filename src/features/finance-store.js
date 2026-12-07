import {data} from '../core/data.js?v=9.79';
const rows=x=>Array.isArray(x)?x:[];
export const money=(c,currency='CAD')=>{if(c==null||!Number.isSafeInteger(Number(c)))return '—';try{return new Intl.NumberFormat('fr-CA',{style:'currency',currency}).format(Number(c)/100);}catch{return '—';}};
export const accountLabels={chequing:'Compte courant',savings:'Épargne',credit:'Carte de crédit',loan:'Prêt',investment:'Placement',other:'Autre compte'};
export async function financeSnapshot(){
 const results=await Promise.allSettled([
 data('bank_connections','?select=id,institution,status,last_synced_at,environment&environment=eq.production&order=created_at.desc'),
 data('bank_accounts','?select=connection_id,account_id,name,account_type,mask,currency,balance_cents,available_cents,limit_cents,statement_balance_cents,minimum_payment_cents,payment_due_on,as_of&finance_visible=eq.true&order=name.asc&limit=200'),
 data('personal_review_items','?select=id,title,kind,amount_cents,importance&domain=eq.finance&order=created_at.desc&limit=500'),
 data('personal_transactions','?select=id,occurred_on,description,amount_cents&order=occurred_on.desc,id.desc&limit=101')]);
 const [connections,allAccounts,budget,imports]=results.map(x=>x.status==='fulfilled'?rows(x.value):[]);
 const ids=new Set(connections.map(x=>x.id));return {connections,accounts:allAccounts.filter(x=>ids.has(x.connection_id)),budget,imports:imports.slice(0,100),importsMore:imports.length>100,partial:results.some(x=>x.status==='rejected')};
}
export async function financeTransactions(connections,{account=null,offset=0,limit=50,period='all'}={}){
 const ids=connections.map(x=>x.id).filter(id=>/^[0-9a-f-]{36}$/i.test(id));if(!ids.length)return {rows:[],more:false};
 let q='?select=connection_id,transaction_id,account_id,occurred_on,description,amount_cents,currency,pending,category,flow_direction&connection_id=in.('+ids.join(',')+')';
 if(account){if(!ids.includes(account.connection_id))return {rows:[],more:false};q+='&connection_id=eq.'+account.connection_id+'&account_id=eq.'+encodeURIComponent('"'+String(account.account_id).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"');}
 if(period!=='all'){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const val=t=>parts.find(x=>x.type===t)?.value;const d=new Date(Date.UTC(Number(val('year')),Number(val('month'))-1,Number(val('day'))));if(period==='month')d.setUTCDate(1);else if(period==='week')d.setUTCDate(d.getUTCDate()-6);else if(period==='year'){d.setUTCMonth(0,1);}else d.setUTCDate(d.getUTCDate()-29);q+='&occurred_on=gte.'+d.toISOString().slice(0,10);}
 const result=rows(await data('bank_visible_transactions',q+'&order=occurred_on.desc,connection_id.asc,transaction_id.asc&limit='+(limit+1)+'&offset='+offset));return {rows:result.slice(0,limit),more:result.length>limit};
}
export function totals(accounts){const groups=new Map();for(const a of accounts){const currency=a.currency;if(!groups.has(currency))groups.set(currency,{currency,assets:0,debt:0,assetsKnown:0,debtKnown:0,missing:0});const g=groups.get(currency);if(a.balance_cents==null||!Number.isSafeInteger(Number(a.balance_cents))||a.account_type==='other'){g.missing++;continue;}if(['credit','loan'].includes(a.account_type)){g.debt+=Number(a.balance_cents);g.debtKnown++;}else{g.assets+=Number(a.balance_cents);g.assetsKnown++;}}return [...groups.values()];}
export function transactionAmount(t){const amount=Math.abs(Number(t.amount_cents));if(!Number.isSafeInteger(amount))return '—';const formatted=money(amount,t.currency||'CAD');return t.flow_direction==='inflow'?'+'+formatted:t.flow_direction==='outflow'?'−'+formatted:formatted;}
