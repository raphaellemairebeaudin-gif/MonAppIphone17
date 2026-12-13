import {data} from '../core/data.js?v=9.50';
import {sessionIdentity} from '../core/auth.js';
import {SUPABASE_URL} from '../core/config.js';
import {node,button} from '../core/dom.js';
const endpoint=SUPABASE_URL+'/functions/v1/reminders-bridge';
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
export function renderReminders(root){
 const identity=sessionIdentity()?.uid||'';
 const consentKey='mon-espace.reminders-install-consent:'+identity;
 const intro=node('div','','settings-group'),install=button('Connecter','settings-row'),installation=node('p','','settings-info');
 intro.append(node('strong','Rappels Apple'),installation,install);root.append(intro);
 let consent=false;try{consent=localStorage.getItem(consentKey)==='yes';}catch{}
 function drawInstall(){install.textContent=consent?'Configuration du raccourci':'Connecter';installation.textContent=consent?'Installation autorisée sur cet appareil. Le raccourci complet préconfiguré n’est pas encore disponible.':'Associe Rappels une seule fois. La synchronisation reste autorisée jusqu’à ta déconnexion.';}
 function promptInstall(){
  if(consent){installation.textContent='Installation autorisée. Le raccourci préconfiguré doit encore être finalisé et signé par Apple. La connexion manuelle existante reste accessible.';return;}
  const d=node('dialog','','thread-context thread-confirm'),card=node('div','','thread-confirm-content'),actions=node('div','','thread-confirm-actions');
  const later=button('Pas maintenant','thread-confirm-cancel'),yes=button('Installer','choice');
  card.append(node('h3','Installer le raccourci ?'),node('p','Autoriser une fois l’installation du raccourci Mon espace pour synchroniser tes tâches avec Rappels Apple. Apple demandera aussi son autorisation.','thread-confirm-description'),actions);actions.append(later,yes);d.append(card);document.body.append(d);
  later.onclick=()=>d.close();yes.onclick=()=>{consent=true;try{localStorage.setItem(consentKey,'yes');}catch{}d.close();drawInstall();};
  d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
 }
 install.onclick=promptInstall;drawInstall();
 const pair=button('Jumeler le raccourci installé','settings-row'),pairStatus=node('p','','settings-info');
 intro.append(pair,pairStatus);
 pair.onclick=async()=>{
  if(pair.disabled)return;
  if(!consent){promptInstall();return;}
  pair.disabled=true;
  try{
   const code=hex(crypto.getRandomValues(new Uint8Array(32)));
   const hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code))));
   if(await data('rpc/reminders_pair_begin','','POST',{p_hash:hash})!==true)throw Error();
   pairStatus.textContent='Ouverture du raccourci Mon espace. Seul le code initial est valable 5 minutes. La connexion reste active jusqu’à sa révocation.';
   location.href='shortcuts://run-shortcut?name='+encodeURIComponent('Mon espace')+'&input=text&text='+encodeURIComponent(code);
  }catch{pairStatus.textContent='Jumelage indisponible. Réessaie.';}finally{pair.disabled=false;}
 };
 const check=async()=>{try{const rows=await data('reminders_bridge_keys','?select=last_synced_at&limit=1');if(rows?.[0]?.last_synced_at)pairStatus.textContent='Synchronisation confirmée.';}catch{}};
 const onReturn=()=>{if(!root.isConnected){document.removeEventListener('visibilitychange',onReturn);return;}if(!document.hidden)check();};
 document.addEventListener('visibilitychange',onReturn);check();

 const legacy=node('details'),summary=node('summary','Configuration manuelle existante');legacy.append(summary);root.append(legacy);
 const g=node('div','','settings-group'),state=node('p','Vérification…','settings-info'),create=button('Générer une clé privée','settings-row'),revoke=button('Déconnecter Rappels','settings-row'),copyUrl=button('Copier l’adresse de synchronisation','settings-row'),copyKey=button('Copier la clé privée','settings-row'),secret=node('input'),info=node('p','La clé donne accès uniquement aux tâches et permet de les marquer terminées. Ne la partage pas.','settings-info');
 secret.type='password';secret.readOnly=true;secret.hidden=true;copyKey.hidden=true;create.disabled=revoke.disabled=true;g.append(state,create,secret,copyKey,copyUrl,revoke,info);legacy.append(g);
 const guide=node('div','','settings-group');guide.append(node('strong','Configuration iPhone'),node('p','Crée une liste « Mon espace » dans Rappels. Dans Raccourcis, utilise Obtenir le contenu de l’URL (GET), avec l’en-tête X-Reminders-Key et la clé privée. La réponse contient la liste tasks, avec id, title, date, time, priority, completed, skipped et marker. Recherche les rappels par leur marqueur dans les notes pour éviter les doublons.','settings-info'),node('p','Le raccourci doit être installé et testé sur ton iPhone. Une automatisation horaire peut ensuite le lancer. Rien ne se synchronise tant que le raccourci n’est pas configuré.','settings-info'));legacy.append(guide);
 let key='',busy=false;
 function show(connected){state.textContent=connected?'Clé active — raccourci iPhone à configurer ou déjà configuré.':'Non connecté';create.textContent=connected?'Remplacer la clé privée':'Générer une clé privée';create.disabled=busy;revoke.disabled=busy||!connected;}
 async function refresh(){try{const rows=await data('reminders_bridge_keys','?select=created_at&limit=1');show(rows.length>0);}catch{state.textContent='Connexion indisponible.';create.disabled=true;revoke.disabled=true;}}
 async function copy(value){try{await navigator.clipboard.writeText(value);state.textContent='Copié. Colle dans Raccourcis.';}catch{state.textContent='Copie impossible. Sélectionne la valeur manuellement.';}}
 copyUrl.onclick=()=>copy(endpoint);copyKey.onclick=()=>{if(key)copy(key);};
 create.onclick=async()=>{if(busy||!confirm('Générer une clé réservée aux tâches ? Une ancienne clé sera invalidée.'))return;busy=true;create.disabled=revoke.disabled=true;try{const uid=sessionIdentity()?.uid;if(!uid)throw Error();const next=hex(crypto.getRandomValues(new Uint8Array(32))),hash=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(next))));const rows=await data('reminders_bridge_keys','?select=user_id&limit=1');const result=rows.length?await data('reminders_bridge_keys','?user_id=eq.'+uid,'PATCH',{token_hash:hash}):await data('reminders_bridge_keys','','POST',{user_id:uid,token_hash:hash});if(!result?.length)throw Error();key=next;secret.value=key;secret.hidden=false;copyKey.hidden=false;}catch{state.textContent='Création non confirmée.';}finally{busy=false;await refresh();}};
 revoke.onclick=async()=>{if(busy||!confirm('Révoquer la clé du raccourci ? Les rappels déjà créés seront conservés.'))return;busy=true;create.disabled=revoke.disabled=true;try{const uid=sessionIdentity()?.uid;if(!uid)throw Error();await data('reminders_bridge_keys','?user_id=eq.'+uid,'DELETE');key='';secret.value='';secret.hidden=copyKey.hidden=true;}catch{state.textContent='Révocation non confirmée.';}finally{busy=false;await refresh();}};
 refresh();
}
