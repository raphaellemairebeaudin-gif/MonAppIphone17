import {SUPABASE_URL,SUPABASE_KEY} from '../core/config.js';
import {validAccessToken,sessionIdentity} from '../core/auth.js';
export async function bankCall(payload){const before=sessionIdentity(),token=await validAccessToken();const same=()=>before&&before.uid===sessionIdentity()?.uid&&before.generation===sessionIdentity()?.generation;if(!token||!same())throw Error('Session expirée');const res=await fetch(SUPABASE_URL+'/functions/v1/plaid-link-production',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit'});const out=await res.json();if(!same())throw Error('Session modifiée');if(!res.ok)throw Error(String(out.code||out.error||'Indisponible'));return out;}

const KEY='mon-espace-plaid-redirect-v1';
let loading=null,recovering=null;
async function sdk(){if(window.Plaid)return;if(!loading)loading=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdn.plaid.com/link/v2/stable/link-initialize.js';s.onload=resolve;s.onerror=()=>{s.remove();loading=null;reject(Error('Plaid indisponible'));};document.head.append(s);});await loading;if(!window.Plaid)throw Error('Plaid indisponible');}
function read(){try{return JSON.parse(sessionStorage.getItem(KEY)||'null');}catch{return null;}}
function clear(){sessionStorage.removeItem(KEY);}
export async function openBankLink(context,{onDone=()=>{},onError=()=>{},receivedRedirectUri}={}){
 const identity=sessionIdentity();if(!identity||context.uid!==identity.uid)throw Error('Session expirée');
 await sdk();let handler,settled=false;const same=()=>identity.uid===sessionIdentity()?.uid&&identity.generation===sessionIdentity()?.generation;
 const finish=()=>{try{handler?.destroy();}catch{}};
 handler=window.Plaid.create({token:context.token,...(receivedRedirectUri?{receivedRedirectUri}:{}),onSuccess:async (publicToken,metadata)=>{if(settled)return;settled=true;try{if(!same())throw Error('Session modifiée');const payload=context.id?{action:'updated',id:context.id}:{action:'exchange',attempt:context.attempt,public_token:publicToken,institution_id:metadata?.institution?.institution_id};sessionStorage.setItem(KEY,JSON.stringify({...context,pending:payload}));const result=await bankCall(payload);if(!result.ok)throw Error('Connexion en attente de récupération.');clear();onDone(result);}catch(e){onError(e);}finally{finish();}},onExit:async err=>{if(settled)return;settled=true;clear();try{if(context.attempt&&same()&&!err)await bankCall({action:'cancel',attempt:context.attempt});onError(Error(err?.error_code||'Connexion annulée.'));}catch(e){onError(e);}finally{finish();}}});
 handler.open();
}
export async function startBankLink(payload,callbacks){await sdk();const uid=sessionIdentity()?.uid;if(!uid)throw Error('Session expirée');if(payload.action==='create'){const recovery=await recoverBank();if(recovery.ok){callbacks.onDone?.(recovery);return;}if(!recovery.none&&!recovery.cancelled)throw Error('Une connexion est en attente de récupération. Ne crée pas de nouvelle connexion.');}const out=await bankCall(payload);const context={uid,token:out.link_token,attempt:out.attempt,id:payload.id,created:Date.now()};try{sessionStorage.setItem(KEY,JSON.stringify(context));}catch(e){if(out.attempt)await bankCall({action:'cancel',attempt:out.attempt});throw e;}await openBankLink(context,callbacks);}
export async function resumeBankLink(callbacks){const url=new URL(location.href);if(!url.searchParams.has('oauth_state_id'))return false;const context=read();if(!context||context.uid!==sessionIdentity()?.uid||Date.now()-context.created>4*3600000){callbacks.onError(Error('Retour Plaid sans session locale. Ne recrée pas la connexion avant vérification.'));return true;}const receivedRedirectUri=location.href;url.searchParams.delete('oauth_state_id');history.replaceState(null,'',url.pathname+url.search+url.hash);await openBankLink(context,{...callbacks,receivedRedirectUri});return true;}

export async function recoverBank(){
 if(recovering)return recovering;
 const uid=sessionIdentity()?.uid;if(!uid)return {ok:false,none:true};
 recovering=(async()=>{const context=read();if(context?.uid===uid&&context.pending){const result=await bankCall(context.pending);if(result.ok||result.cancelled)clear();return result;}const result=await bankCall({action:'recover'});if(result.ok||result.cancelled)clear();return result;})().finally(()=>{recovering=null;});
 return recovering;
}
