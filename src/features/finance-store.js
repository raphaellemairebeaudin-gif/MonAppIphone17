import {data} from '../core/data.js?v=10.19';
import {SUPABASE_URL,SUPABASE_KEY} from '../core/config.js';
import {validAccessToken,sessionIdentity} from '../core/auth.js';
const rows=x=>Array.isArray(x)?x:[];
export async function refreshFinanceConnection(id,action='foreground_refresh'){
 const before=sessionIdentity(),token=await validAccessToken(),after=sessionIdentity();
 if(!before||!after||before.uid!==after.uid||before.generation!==after.generation||!token)return null;
 const res=await fetch(SUPABASE_URL+'/functions/v1/plaid-link-production',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,id}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(60000)});
 const final=sessionIdentity();if(!final||final.uid!==before.uid||final.generation!==before.generation||!res.ok)return null;
 return res.json();
}
function preferredBalance(a){
 const age=Date.now()-Date.parse(a.live_balance_at||'');
 if(!Number.isFinite(age)||age<0||age>1800000||a.live_balance_cents==null)return a;
 return {...a,balance_cents:a.live_balance_cents,available_cents:a.live_available_cents??a.available_cents};
}

export const money=(c,currency='CAD')=>{if(c==null||!Number.isSafeInteger(Number(c)))return '—';try{return new Intl.NumberFormat('fr-CA',{style:'currency',currency}).format(Number(c)/100);}catch{return '—';}};
export const accountLabels={chequing:'Compte courant',savings:'Épargne',credit:'Carte de crédit',loan:'Prêt',investment:'Placement',other:'Autre compte'};
export async function financeSnapshot(){
 const results=await Promise.allSettled([
 data('bank_connections','?select=id,institution,status,last_synced_at,environment&environment=eq.production&order=created_at.desc'),
 data('bank_accounts','?select=connection_id,account_id,name,account_type,mask,currency,balance_cents,available_cents,limit_cents,statement_balance_cents,minimum_payment_cents,payment_due_on,as_of,live_balance_cents,live_available_cents,live_balance_at&finance_visible=eq.true&order=name.asc&limit=200'),
 data('personal_review_items','?select=id,title,kind,amount_cents,importance&domain=eq.finance&order=created_at.desc&limit=500'),
 data('personal_transactions','?select=id,occurred_on,description,amount_cents&order=occurred_on.desc,id.desc&limit=101')]);
 const [connections,allAccounts,budget,imports]=results.map(x=>x.status==='fulfilled'?rows(x.value):[]);
 const ids=new Set(connections.map(x=>x.id));return {connections,accounts:allAccounts.filter(x=>ids.has(x.connection_id)&&x.finance_visible!==false).map(preferredBalance),budget,imports:imports.slice(0,100),importsMore:imports.length>100,partial:results.some(x=>x.status==='rejected')};
}
export async function financeTransactions(connections,{account=null,offset=0,limit=50,period='all'}={}){
 const ids=connections.map(x=>x.id).filter(id=>/^[0-9a-f-]{36}$/i.test(id));if(!ids.length)return {rows:[],more:false};
 let q='?select=connection_id,transaction_id,account_id,occurred_on,description,amount_cents,currency,pending,category,flow_direction&connection_id=in.('+ids.join(',')+')';
 if(account){if(!ids.includes(account.connection_id))return {rows:[],more:false};q+='&connection_id=eq.'+encodeURIComponent(account.connection_id)+'&account_id=eq.'+encodeURIComponent(String(account.account_id));}
 if(period!=='all'){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const val=t=>parts.find(x=>x.type===t)?.value;const d=new Date(Date.UTC(Number(val('year')),Number(val('month'))-1,Number(val('day'))));if(period==='month')d.setUTCDate(1);else if(period==='week')d.setUTCDate(d.getUTCDate()-6);else if(period==='year'){d.setUTCMonth(0,1);}else d.setUTCDate(d.getUTCDate()-29);q+='&occurred_on=gte.'+d.toISOString().slice(0,10);}
 const result=rows(await data('bank_visible_transactions',q+'&order=occurred_on.desc,connection_id.asc,transaction_id.asc&limit='+(limit+1)+'&offset='+offset));return {rows:result.slice(0,limit),more:result.length>limit};
}
export function totals(accounts){const groups=new Map();for(const a of accounts){const currency=a.currency;if(!groups.has(currency))groups.set(currency,{currency,assets:0,debt:0,assetsKnown:0,debtKnown:0,missing:0});const g=groups.get(currency);if(a.balance_cents==null||!Number.isSafeInteger(Number(a.balance_cents))||a.account_type==='other'){g.missing++;continue;}if(['credit','loan'].includes(a.account_type)){g.debt+=Number(a.balance_cents);g.debtKnown++;}else{g.assets+=Number(a.balance_cents);g.assetsKnown++;}}return [...groups.values()];}

const txText=t=>String(t.description||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const txCategory=t=>String(t.category||'').toUpperCase();
const creditPayment=t=>/^(LOAN_PAYMENTS_CREDIT_CARD_PAYMENT)$/.test(txCategory(t))||/paiement (?:de |sur )?(?:carte|visa|mastercard)|credit card payment|payment thank you/.test(txText(t));
const transferLike=t=>t.flow_direction==='transfer'||/^TRANSFER_/.test(txCategory(t))||creditPayment(t)||/virement|transfert|transfer|interac/.test(txText(t));
export function transactionKind(t){
 const c=txCategory(t),d=txText(t);
 if(t.internalPair)return {label:'Transfert interne',icon:'↔',tone:'neutral'};
 if(creditPayment(t))return {label:'Paiement de carte',icon:'↔',tone:'neutral'};
 if(/interac|e-transfer|virement (?:recu|envoye)/.test(d))return {label:c.startsWith('TRANSFER_IN')||t.flow_direction==='inflow'? 'Virement reçu':c.startsWith('TRANSFER_OUT')||t.flow_direction==='outflow'?'Virement envoyé':'Virement Interac',icon:'↔',tone:'neutral'};
 if(transferLike(t))return {label:'Transfert · destination non confirmée',icon:'↔',tone:'neutral'};
 if(/remboursement|refund|ristourne/.test(d))return {label:'Remboursement',icon:'↩',tone:'in'};
 if(/^INCOME/.test(c)||t.flow_direction==='inflow')return {label:/paie|payroll|salaire/.test(d)||c.includes('WAGES')?'Salaire':'Entrée d’argent',icon:'↓',tone:'in'};
 if(/^BANK_FEES/.test(c)||/frais bancaire|bank fee/.test(d))return {label:'Frais bancaires',icon:'−',tone:'out'};
 if(/^LOAN_PAYMENTS/.test(c))return {label:'Paiement de prêt',icon:'−',tone:'out'};
 if(/preautorise|pre-authorized|preauthorized|direct debit|prelevement/.test(d))return {label:'Prélèvement',icon:'↑',tone:'out'};
 if(/retrait|withdrawal|atm/.test(d))return {label:'Retrait',icon:'↑',tone:'out'};
 if(t.flow_direction==='outflow')return {label:'Achat / dépense',icon:'↑',tone:'out'};
 return {label:'Type indéterminé',icon:'·',tone:'neutral'};
}

const cleanName=s=>String(s||'').replace(/\s+/g,' ').replace(/^[\s/;:–-]+|[\s/;:–-]+$/g,'').trim();
export function transactionName(t){
 const raw=cleanName(t.description),d=txText(t);
 if(!raw)return 'Transaction';
 if(/\bc\s+lac roix\b|\bc\s+lacroix(?:\s+inc\b|\/)/.test(d)&&/paie|payroll|salaire/.test(d))return 'Construction Lacroix';
 if(/fixed service charges|frais de service fixes/.test(d))return 'Frais de service';
 if(t.internalPair)return t.internalPair.other;
 if(/interac|e-transfer/.test(d)){
 const person=raw.match(/(?:to|from|vers|de|à)\s*\/\s*([^/]+)/i)?.[1];
 if(person)return cleanName(person);
 }
 const party=raw.match(/^(?:internet payment|paiement internet|online payment)\s+(?:from|to|de|à|vers)\s*\/?\s*([^/]+)/i)?.[1];
 if(party)return cleanName(party);
 return raw.replace(/\s+(?:#|no\.?\s+)\d{3,}$/i,'').trim()||raw;
}
export function transactionVisual(t){
 const kind=transactionKind(t),c=txCategory(t),d=txText(t);
 const make=(label,icon,tone)=>({label,icon,tone});
 if(kind.label==='Salaire')return make('Salaire','salary','income');
 if(kind.label==='Entrée d’argent')return make(kind.label,'income','income');
 if(kind.label==='Remboursement')return make(kind.label,'refund','refund');
 if(kind.label==='Paiement de carte')return make(kind.label,'card','transfer');
 if(kind.label==='Transfert interne')return make('Transfert interne probable','transfer','transfer');
 if(kind.label.startsWith('Virement'))return make(kind.label,'transfer','transfer');
 if(kind.label.startsWith('Transfert'))return make(kind.label,'transfer','transfer');
 if(kind.label==='Frais bancaires')return make(kind.label,'fee','fee');
 if(kind.label==='Retrait')return make(kind.label,'cash','fee');
 if(kind.label==='Paiement de prêt')return make(kind.label,'bank','fee');
 if(kind.tone==='out'){
 if(/insurance|assurance|cooperators|co-operators/.test(d))return make('Assurance','shield','bill');
 if(/\besso\b|\bpetro.canada\b|\bshell\b|\bultramar\b|\bdepanneur\b|\bcouche.tard\b|\bcircle.k\b|\b7.eleven\b|\bharnois\b|\bcrevier\b|\bsonic\b|\bintermarche express\b|station.service|gas station|convenience store/.test(d)||/TRANSPORTATION_GAS|GENERAL_MERCHANDISE_CONVENIENCE_STORES/.test(c))return make('Dépanneur / Essence','fuel','fuel');
 if(/^FOOD_AND_DRINK/.test(c)||/tim hortons|harveys|harvey.s/.test(d))return make('Restauration','food','food');
 if(/^TRANSPORTATION/.test(c))return make('Transport','fuel','fuel');
 if(/^GENERAL_MERCHANDISE/.test(c))return make('Magasinage','bag','expense');
 if(/^RENT_AND_UTILITIES/.test(c)||kind.label==='Prélèvement')return make(kind.label==='Prélèvement'?'Prélèvement':'Facture','bill','bill');
 return make('Achat / dépense','bag','expense');
 }
 return make(kind.label,'unknown','neutral');
}

export function classifyFinanceTransactions(transactions,accounts){
 const names=new Map(accounts.map(a=>[JSON.stringify([a.connection_id,a.account_id]),a.name]));
 const key=t=>JSON.stringify([t.connection_id,t.account_id]);
 const direction=t=>t.flow_direction==='inflow'||txCategory(t).startsWith('TRANSFER_IN')?'in':t.flow_direction==='outflow'||txCategory(t).startsWith('TRANSFER_OUT')?'out':null;
 const candidates=new Map();
 for(const t of transactions){if(!transferLike(t)||!direction(t)||t.pending||!t.amount_cents||!t.currency||t.currency==='XXX')continue;const k=JSON.stringify([t.currency,t.amount_cents]);if(!candidates.has(k))candidates.set(k,[]);candidates.get(k).push(t);}
 const pairs=new Map();
 for(const group of candidates.values()){
 const matches=t=>group.filter(o=>key(o)!==key(t)&&direction(o)!==direction(t)&&o.occurred_on===t.occurred_on&&!/interac|e-transfer/.test(txText(o))&&!/interac|e-transfer/.test(txText(t)));
 for(const t of group){const m=matches(t);if(m.length===1&&matches(m[0]).length===1){pairs.set(t,{other:names.get(key(m[0]))||'Autre compte',direction:direction(t)});}}
 }
 return transactions.map(t=>pairs.has(t)?{...t,internalPair:pairs.get(t)}:t);
}

export function transactionAmount(t){const amount=Math.abs(Number(t.amount_cents));if(!Number.isSafeInteger(amount))return '—';const formatted=money(amount,t.currency||'CAD');return t.internalPair?.direction==='in'||t.flow_direction==='inflow'||txCategory(t).startsWith('TRANSFER_IN')?'+'+formatted:t.internalPair?.direction==='out'||t.flow_direction==='outflow'||txCategory(t).startsWith('TRANSFER_OUT')?'−'+formatted:formatted;}

export async function allVisibleFinanceTransactions(snapshot,stillCurrent=()=>true){
 const allowed=new Set(snapshot.accounts.map(a=>JSON.stringify([a.connection_id,a.account_id])));
 if(!allowed.size)return [];const seen=new Set(),out=[];let offset=0;
 for(;;){if(!stillCurrent())return null;const result=await financeTransactions(snapshot.connections,{offset,limit:400,period:'all'});if(!stillCurrent())return null;
 for(const t of result.rows){const account=JSON.stringify([t.connection_id,t.account_id]),id=JSON.stringify([t.connection_id,t.transaction_id]);if(allowed.has(account)&&!seen.has(id)){seen.add(id);out.push(t);}}
 if(!result.more)return classifyFinanceTransactions(out,snapshot.accounts);if(!result.rows.length)throw Error('Pagination incomplète');offset+=result.rows.length;
 }
}
export function chartRange(period,today,first){
 const start=new Date(today+'T00:00:00Z');
 if(period==='week')start.setUTCDate(start.getUTCDate()-6);
 else if(period==='month')start.setUTCMonth(start.getUTCMonth(),1);
 else if(period==='year')start.setUTCMonth(0,1);
 else if(first&&first<=today)return [first,today];
 return [start.toISOString().slice(0,10),today];
}
export function aggregateFinanceHistory(transactions,accounts,{start,end,includePending=true}){
 const selected=new Set(accounts.map(a=>JSON.stringify([a.connection_id,a.account_id]))),groups=new Map(),seen=new Set();
 for(const t of transactions){if(!selected.has(JSON.stringify([t.connection_id,t.account_id]))||typeof t.occurred_on!=='string'||t.occurred_on<start||t.occurred_on>end||!/^\d{4}-\d{2}-\d{2}$/.test(t.occurred_on))continue;
 const id=JSON.stringify([t.connection_id,t.transaction_id]);if(seen.has(id))continue;seen.add(id);
 const currency=t.currency||'CAD';if(!groups.has(currency))groups.set(currency,{currency,income:0,expense:0,pending:0,transfers:0,unknown:0,count:0,days:new Map()});const g=groups.get(currency);
 if(t.pending){g.pending++;if(!includePending)continue;}
 g.count++;if(t.internalPair||t.flow_direction==='transfer'||creditPayment(t)){g.transfers++;continue;}
 if(!['inflow','outflow'].includes(t.flow_direction)||t.amount_cents==null||!Number.isSafeInteger(Number(t.amount_cents))){g.unknown++;continue;}
 const a=Math.abs(Number(t.amount_cents));g[t.flow_direction==='inflow'?'income':'expense']+=a;g.days.set(t.occurred_on,(g.days.get(t.occurred_on)||0)+(t.flow_direction==='inflow'?a:-a));
 }
 const from=Date.parse(start+'T00:00:00Z'),to=Date.parse(end+'T00:00:00Z');
 return [...groups.values()].map(g=>{let total=0;const points=[{date:start,value:0}];for(let d=from;d<=to;d+=86400000){const day=new Date(d).toISOString().slice(0,10);total+=g.days.get(day)||0;points.push({date:day,value:total});}return {...g,points,net:total};});
}

export function accountHistory(transactions,account){return transactions.filter(t=>t.connection_id===account.connection_id&&t.account_id===account.account_id);}

export async function dailyNetHistory(currency,offset=0,limit=60){
 if(!/^[A-Z]{3}$/.test(currency))return [];
 return rows(await data('bank_daily_net_history','?select=day,currency,net_cents,assets_cents,debt_cents,account_count,captured_at,oldest_balance_at,complete&currency=eq.'+currency+'&order=day.desc&limit='+limit+'&offset='+offset));
}
