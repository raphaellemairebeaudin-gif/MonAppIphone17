import {data} from '../core/data.js?v=10.14';
import {validAccessToken,currentUser,sessionIdentity} from '../core/auth.js';
import {SUPABASE_URL,SUPABASE_KEY} from '../core/config.js';
import {node,idQuery} from '../core/dom.js';
const supported=()=>('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window);
async function call(action,id){const token=await validAccessToken();if(!token)throw Error();const r=await fetch(SUPABASE_URL+'/functions/v1/personal-push',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,id}),cache:'no-store'});if(!r.ok)throw Error();return r.json();}
function bytes(s){const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));return Uint8Array.from(b,c=>c.charCodeAt(0));}
async function findDevice(sub){if(!sub)return null;const rows=await data('personal_push_devices','?select=*&endpoint=eq.'+encodeURIComponent(sub.endpoint)+'&limit=1');return rows[0]||null;}
export async function disableDevice(){if(!supported())return;const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();if(!sub)return;const d=await findDevice(sub);if(d)await data('personal_push_devices',idQuery(d.id),'DELETE');await sub.unsubscribe();}
const defaults={tasks:false,goals:false,insights:false,reminder_hour:8,quiet_start:22,quiet_end:7,daily_enabled:true,quiet_enabled:true};
const fields=Object.keys(defaults);
const values=p=>Object.fromEntries(fields.map(k=>[k,p[k]]));
const enabled=p=>p.tasks||p.goals||p.insights;
const prefTable='personal_notification_preferences';
const prefQuery=uid=>'?user_id=eq.'+encodeURIComponent(uid);
function guard(identity){const now=sessionIdentity();return identity&&now&&identity.uid===now.uid&&identity.generation===now.generation;}
async function readPreferences(identity){
 if(!guard(identity))throw Error('Session modifiée');
 const rows=await data(prefTable,prefQuery(identity.uid)+'&limit=1');
 if(!guard(identity))throw Error('Session modifiée');
 return rows[0]||null;
}
let recovery=null;
async function ensureDevice(identity,prefs){
 if(!guard(identity)||!supported()||Notification.permission!=='granted'||!enabled(prefs))return false;
 const reg=await navigator.serviceWorker.ready;if(!guard(identity))return false;
 let sub=await reg.pushManager.getSubscription();if(!guard(identity))return false;
 if(!sub){const k=await call('key');if(!guard(identity))return false;sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(k.publicKey)});}
 if(!guard(identity))return false;
 const existing=await findDevice(sub);if(!guard(identity))return false;
 const latest=await readPreferences(identity);if(!latest||!guard(identity)||!enabled(latest))return false;
 const v=sub.toJSON();const body={...values(latest),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Toronto'};
 if(existing){if(fields.every(k=>existing[k]===body[k])&&existing.timezone===body.timezone&&existing.p256dh===v.keys.p256dh&&existing.auth_key===v.keys.auth)return true;const rows=await data('personal_push_devices',idQuery(existing.id),'PATCH',{...body,p256dh:v.keys.p256dh,auth_key:v.keys.auth});return !!rows?.length;}
 try{const rows=await data('personal_push_devices','','POST',{...body,endpoint:sub.endpoint,p256dh:v.keys.p256dh,auth_key:v.keys.auth});return !!rows?.length;}catch(e){if(!guard(identity))throw e;const found=await findDevice(sub);if(!found)throw e;const rows=await data('personal_push_devices',idQuery(found.id),'PATCH',body);return !!rows?.length;}
}
export async function restorePushPreferences(){
 const identity=sessionIdentity();if(!identity||!supported()||Notification.permission!=='granted')return false;
 if(recovery&&recovery.identity.uid===identity.uid&&recovery.identity.generation===identity.generation)return recovery.promise;
 const job={identity};job.promise=(async()=>{const prefs=await readPreferences(identity);return prefs?ensureDevice(identity,prefs):false;})();recovery=job;try{return await job.promise;}finally{if(recovery===job)recovery=null;}
}
export function renderPush(root){
 const panel=node('section','','notification-settings'),status=node('p','','notification-status'),tasks=node('input'),goals=node('input'),insights=node('input'),hour=node('select'),quietStart=node('select'),quietEnd=node('select');
 status.setAttribute('role','status');
 const daily=node('input'),quiet=node('input');daily.type=quiet.type='checkbox';daily.className=quiet.className='figma-switch';daily.setAttribute('role','switch');quiet.setAttribute('role','switch');const controls=[tasks,goals,insights,daily,quiet,hour,quietStart,quietEnd];
 const group=(title)=>{const section=node('section','','notification-section'),card=node('div','','settings-group');section.append(node('h2',title),card);panel.append(section);return card;};
 const row=(card,label,control,detail='')=>{const line=node('label','','notification-row'),copy=node('span','','settings-copy');copy.append(node('strong',label));if(detail)copy.append(node('small',detail));line.append(copy,control);card.append(line);};
 for(const c of [tasks,goals,insights]){c.type='checkbox';c.setAttribute('role','switch');}
 for(const select of [hour,quietStart,quietEnd])for(let h=0;h<24;h++){const o=node('option',String(h).padStart(2,'0')+':00');o.value=String(h);select.append(o);}
 const types=group('Alertes');row(types,'Tâches',tasks);row(types,'Objectifs',goals);row(types,'Recommandations',insights);for(const c of [tasks,goals,insights])c.className='figma-switch';
 const reminders=group('');row(reminders,'Rappel quotidien',daily);row(reminders,'Heure du rappel',hour);
 const silence=group('');row(silence,'Heures silencieuses',quiet);row(silence,'Début',quietStart);row(silence,'Fin',quietEnd);
 for(const sel of [hour,quietStart,quietEnd]){const wrap=node('div','','time-stepper'),minus=node('button','−'),plus=node('button','+');minus.type=plus.type='button';minus.setAttribute('aria-label','Diminuer l’heure');plus.setAttribute('aria-label','Augmenter l’heure');sel.replaceWith(wrap);wrap.append(minus,sel,plus);minus.onclick=()=>{if(sel.disabled)return;sel.value=String((Number(sel.value)+23)%24);sel.dispatchEvent(new Event('change'))};plus.onclick=()=>{if(sel.disabled)return;sel.value=String((Number(sel.value)+1)%24);sel.dispatchEvent(new Event('change'))};for(const o of sel.options)o.textContent=Number(o.value)+' h 00';}
 panel.append(status);root.append(panel);
 let prefs=null,busy=false;const identity=sessionIdentity();const active=()=>panel.isConnected&&guard(identity);
 const lock=state=>{for(const c of controls)c.disabled=state;};
 function display(d){tasks.checked=!!d.tasks;goals.checked=!!d.goals;insights.checked=!!d.insights;hour.value=d.reminder_hour;quietStart.value=d.quiet_start;quietEnd.value=d.quiet_end;daily.checked=d.daily_enabled!==false;quiet.checked=d.quiet_enabled!==false;}
 const keys=new Map([[tasks,'tasks'],[goals,'goals'],[insights,'insights'],[hour,'reminder_hour'],[quietStart,'quiet_start'],[quietEnd,'quiet_end'],[daily,'daily_enabled'],[quiet,'quiet_enabled']]);
 display(defaults);lock(true);
 function permissionStatus(){return !supported()?'Installe l’application sur ton écran d’accueil pour recevoir les notifications.':Notification.permission==='denied'?'Préférences conservées. Autorise les notifications dans les réglages iOS.':Notification.permission!=='granted'&&enabled(prefs||defaults)?'Préférences conservées. Autorise les notifications sur cet appareil.':'';}
 const activate=node('button','Autoriser sur cet appareil','primary');activate.type='button';activate.hidden=true;panel.append(activate);
 function ready(){lock(!prefs);activate.hidden=!prefs||!supported()||!enabled(prefs)||Notification.permission==='granted';}
 async function refresh(){const saved=await readPreferences(identity);if(!active())return;prefs=saved||{...defaults};display(prefs);ready();status.textContent=permissionStatus();if(saved&&enabled(saved)&&supported()&&Notification.permission==='granted'){try{await restorePushPreferences();}catch{if(active())status.textContent='Préférences conservées. Notifications de cet appareil à vérifier.';}}}
 async function activateDevice(){if(!supported())return;const permission=Notification.permission==='default'?await Notification.requestPermission():Notification.permission;if(permission==='granted'){const ok=await restorePushPreferences();if(!ok&&active()&&enabled(prefs))status.textContent='Préférences enregistrées. Connexion de notification à vérifier.';}else if(active())status.textContent=permissionStatus();}
 activate.onclick=async()=>{if(busy||!active())return;busy=true;lock(true);try{await activateDevice();if(active()&&!status.textContent)status.textContent=permissionStatus();}catch{if(active())status.textContent='Préférences conservées. Réessaie d’autoriser cet appareil.';}finally{busy=false;if(active())ready();}};
 async function save(control){
 if(busy||!active()||!prefs)return;
 const key=keys.get(control),value=control.type==='checkbox'?control.checked:Number(control.value),next={...prefs,[key]:value};
 const h=next.reminder_hour,a=next.quiet_start,b=next.quiet_end;if(next.daily_enabled!==false&&next.quiet_enabled!==false&&a!==b&&(a<b?h>=a&&h<b:h>=a||h<b)){display(prefs);status.textContent='Le rappel doit être en dehors des heures silencieuses.';return;}
 busy=true;lock(true);
 // Request permission during the user's gesture, independently of storing preferences.
 let permissionJob=null;if(control.type==='checkbox'&&value&&supported()&&Notification.permission==='default'){try{permissionJob=Notification.requestPermission().catch(()=>null);}catch{}}
 try{
 let result;if(prefs.user_id){result=await data(prefTable,prefQuery(identity.uid),'PATCH',{[key]:value});}else{try{result=await data(prefTable,'','POST',values(next));}catch(e){if(!guard(identity))throw e;const existing=await readPreferences(identity);if(!existing)throw e;result=await data(prefTable,prefQuery(identity.uid),'PATCH',{[key]:value});}}
 if(!result?.length)throw Error('Enregistrement non confirmé');prefs=result[0];if(active()){display(prefs);status.textContent=permissionStatus();}
 if(permissionJob)await permissionJob;
 if(guard(identity)&&supported()&&Notification.permission==='granted'&&enabled(prefs)){try{const ok=await restorePushPreferences();if(active())status.textContent=ok?'':'Préférences enregistrées. Notifications de cet appareil à vérifier.';}catch{if(active())status.textContent='Préférences enregistrées. Notifications de cet appareil à vérifier.';}}else if(active())status.textContent=permissionStatus();
 }catch{if(active()){display(prefs);status.textContent='Modification non enregistrée. Réessaie.';}}finally{busy=false;if(active())ready();}
 }
 for(const c of controls)c.onchange=()=>save(c);
 refresh().catch(()=>{if(active())status.textContent='Réglages temporairement indisponibles. Réessaie en rouvrant la page.';});
}
