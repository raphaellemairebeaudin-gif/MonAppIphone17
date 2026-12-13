import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
const KEY='mon-espace.session.v1', LOCK='mon-espace.auth.v1';
let session=null,pending=null,generation=0,persistent=false;
function read(){try{return localStorage.getItem(KEY);}catch{return null;}}
function write(value){try{if(value)localStorage.setItem(KEY,value);else localStorage.removeItem(KEY);return true;}catch{return false;}}
function locked(fn){return navigator.locks?.request?navigator.locks.request(LOCK,fn):fn();}
async function request(path,options={}){
 const response=await fetch(SUPABASE_URL+'/auth/v1/'+path,{...options,headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json',...options.headers},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
 if(!response.ok){const e=new Error('Authentification indisponible.');e.status=response.status;throw e;}
 return response.status===204?null:response.json();
}
function decodeStored(){try{const v=JSON.parse(read());return typeof v?.refresh==='string'&&typeof v?.uid==='string'?v:null;}catch{return null;}}
function accept(data,remember,expected=null){
 if(typeof data.access_token!=='string'||typeof data.refresh_token!=='string'||!data.user?.id||!Number.isFinite(Number(data.expires_in))||Number(data.expires_in)<=0||(expected&&data.user.id!==expected))throw Error('Session invalide');
 session={token:data.access_token,refresh:data.refresh_token,user:{id:data.user.id,email:data.user.email,phone:data.user.phone,user_metadata:data.user.user_metadata||{}},expires:Date.now()+Number(data.expires_in)*1000};
 persistent=remember&&write(JSON.stringify({refresh:session.refresh,uid:session.user.id}));
 return session.user;
}
export async function signIn(email,password,remember=true){
 const epoch=++generation;return locked(async()=>{
 const data=await request('token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});
 if(epoch!==generation)throw Error('Connexion annulée');
 write(null);return accept(data,remember);
 });
}
export function sessionIdentity(){return session?{uid:session.user.id,generation}:null;}
export function currentUser(){return session&&session.expires>Date.now()?session.user:null;}
export function accessToken(){return currentUser()?session.token:null;}
export async function renewSession(force=false){
 if(pending)return pending;
 if(!force&&session&&session.expires>Date.now()+60000)return session.user;
 const epoch=generation;
 pending=locked(async()=>{
  if(epoch!==generation)return null;
  const stored=decodeStored();
  if(persistent&&(!stored||stored.uid!==session?.user.id)){session=null;persistent=false;return null;}
  const refresh=persistent?stored.refresh:session?.refresh||stored?.refresh;
  const expected=session?.user.id||stored?.uid;
  const remember=persistent||!session;
  if(!refresh){session=null;return null;}
  try{
   const data=await request('token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:refresh})});
   if(epoch!==generation)return null;
   return accept(data,remember,expected);
  }catch(e){
   if(epoch!==generation)return null;
   if([400,401,403].includes(e.status)){if(decodeStored()?.refresh===refresh)write(null);session=null;persistent=false;return null;}
   throw e;
  }
 }).finally(()=>{pending=null;});
 return pending;
}
export async function restoreSession(){return renewSession(true);}
export async function validAccessToken(){await renewSession();return accessToken();}
export async function signOut(){
 const token=accessToken(),refresh=persistent?decodeStored()?.refresh:session?.refresh||decodeStored()?.refresh;
 ++generation;session=null;persistent=false;write(null);
 await locked(async()=>{if(token){await request('logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+token}});}else if(refresh){const data=await request('token?grant_type=refresh_token',{method:'POST',body:JSON.stringify({refresh_token:refresh})});await request('logout?scope=local',{method:'POST',headers:{Authorization:'Bearer '+data.access_token}});}});
}
export function handleStorageChange(event){if((event.key===KEY||event.key===null)&&persistent){const stored=decodeStored();if(!stored||stored.uid!==session?.user.id){++generation;session=null;persistent=false;return true;}}return false;}

export async function updateProfile(patch){const token=await validAccessToken();if(!token)throw Error('Session expirée');const before=sessionIdentity();const u=await request('user',{method:'PUT',headers:{Authorization:'Bearer '+token},body:JSON.stringify(patch)});if(before.uid!==sessionIdentity()?.uid||before.generation!==sessionIdentity()?.generation)throw Error('Session modifiée');session.user.email=u.email;session.user.phone=u.phone;session.user.user_metadata=u.user_metadata||{};return session.user;}
