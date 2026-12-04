import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
let session=null;
async function request(path,options={}){const headers={apikey:SUPABASE_KEY,'Content-Type':'application/json',...options.headers};const response=await fetch(SUPABASE_URL+'/auth/v1/'+path,{...options,headers,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw new Error('Authentification indisponible ou identifiants invalides.');return response.status===204?null:response.json();}
export async function signIn(email,password){const data=await request('token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})});if(!data.access_token||!data.user?.id)throw new Error('Session invalide');session={token:data.access_token,user:data.user,expires:Date.now()+Number(data.expires_in||3600)*1000};return session.user;}
export function currentUser(){return session&&session.expires>Date.now()?session.user:null;}
export async function signOut(){const token=session?.token;session=null;if(token)await request('logout',{method:'POST',headers:{Authorization:'Bearer '+token}});}

export function accessToken(){return currentUser()?session.token:null;}
