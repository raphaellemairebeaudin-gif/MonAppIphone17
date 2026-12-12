import {restoreSession,signIn,validAccessToken,sessionIdentity} from './core/auth.js';
import {SUPABASE_URL,SUPABASE_KEY} from '../../src/core/config.js';
import {createFinanceGame} from './features/finance-game.js';
const login=document.querySelector('#login'),form=login.querySelector('form'),status=document.querySelector('#status'),refresh=document.querySelector('#refresh'),root=document.querySelector('#game');
let game=null,busy=false;
async function load(){if(busy)return;busy=true;refresh.disabled=true;try{const token=await validAccessToken();if(!token)throw Error('Connexion requise');const uid=sessionIdentity()?.uid;const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit'}).formatToParts(new Date());const y=date.find(x=>x.type==='year').value,m=date.find(x=>x.type==='month').value;const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/finance_visual_month',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({p_month:y+'-'+m+'-01'}),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});if(!res.ok||uid!==sessionIdentity()?.uid)throw Error('Bilan indisponible');game.update(await res.json());status.textContent='';}catch{status.textContent='Impossible de lire le bilan. Tes finances restent inchangées.';}finally{busy=false;refresh.disabled=false;}}
async function show(){login.hidden=true;refresh.hidden=false;root.replaceChildren();game=createFinanceGame(root);await load();}
form.onsubmit=async e=>{e.preventDefault();const submit=form.querySelector('button');submit.disabled=true;try{await signIn(form.elements.email.value,form.elements.password.value,true);form.reset();await show();}catch{status.textContent='Connexion impossible. Vérifie tes identifiants.';}finally{submit.disabled=false;}};
refresh.onclick=load;
try{await restoreSession();if(sessionIdentity())await show();else{login.hidden=false;status.textContent='';}}catch{login.hidden=false;status.textContent='';}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&game)load();});
