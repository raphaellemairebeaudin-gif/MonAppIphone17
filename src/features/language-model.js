import {SUPABASE_URL,SUPABASE_KEY} from '../core/config.js';
import {validAccessToken,sessionIdentity} from '../core/auth.js';
const key=uid=>'mon-espace.llm-consent.v1:'+uid;
export function enabled(){try{const s=sessionIdentity();return !!s&&localStorage.getItem(key(s.uid))==='yes';}catch{return false;}}
export function setEnabled(value){try{const s=sessionIdentity();if(!s)return false;if(value)localStorage.setItem(key(s.uid),'yes');else localStorage.removeItem(key(s.uid));return enabled()===value;}catch{return false;}}
async function invoke(body){
 const before=sessionIdentity();const token=await validAccessToken();const after=sessionIdentity();if(!token||!before||!after||before.uid!==after.uid||before.generation!==after.generation)return null;
 try{const res=await fetch(SUPABASE_URL+'/functions/v1/agent-language',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(33000)});const end=sessionIdentity();if(!end||end.uid!==before.uid||end.generation!==before.generation)return null;const data=await res.json();return res.ok?data:{error:data.error||'unavailable'};}catch{return null;}
}
export const languageStatus=()=>invoke({mode:'status'});
export function canGenerate(text,intent){
 if(typeof text!=='string'||text.length>2500)return false;
 const n=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\b(?:supprim\w*|effac\w*|annul\w*|ajout\w*|creer|cree|modifi\w*|transfer\w*|achete\w*|vend\w*|envoi\w*|envoie|enregistr\w*|coch\w*|decoche\w*|mot de passe|secret|identifiant bancaire)\b/.test(n))return false;
 return ['unknown','topicClarify','multi','social','hello','explain','apply','compare','capability'].includes(intent?.kind)&&!(intent.kind==='social'&&intent.style==='identity');
}
export async function generate(text,history){
 if(!enabled())return null;
 const context=(Array.isArray(history)?history:[]).slice(-6).filter(r=>['user','assistant'].includes(r.role)&&typeof r.content==='string'&&r.content.trim()&&!/\b(?:mot de passe|secret|identifiant bancaire)\b/i.test(r.content)).map(r=>({role:r.role,content:r.content.slice(0,1200)}));
 const data=await invoke({consent:true,text,history:context});return typeof data?.reply==='string'&&data.reply.trim()?data.reply:null;
}
