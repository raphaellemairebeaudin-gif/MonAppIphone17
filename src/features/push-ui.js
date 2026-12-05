import {data} from '../core/data.js';
import {validAccessToken,currentUser} from '../core/auth.js';
import {SUPABASE_URL,SUPABASE_KEY} from '../core/config.js';
import {node,button,field,idQuery} from '../core/dom.js';
const supported=()=>('serviceWorker' in navigator)&&('PushManager' in window)&&('Notification' in window);
async function call(action,id){const token=await validAccessToken();if(!token)throw Error();const r=await fetch(SUPABASE_URL+'/functions/v1/personal-push',{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action,id}),cache:'no-store'});if(!r.ok)throw Error();return r.json();}
function bytes(s){const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));return Uint8Array.from(b,c=>c.charCodeAt(0));}
async function findDevice(sub){if(!sub)return null;const rows=await data('personal_push_devices','?select=*&endpoint=eq.'+encodeURIComponent(sub.endpoint)+'&limit=1');return rows[0]||null;}
export async function disableDevice(){if(!supported())return;const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();if(!sub)return;const d=await findDevice(sub);if(d)await data('personal_push_devices',idQuery(d.id),'DELETE');await sub.unsubscribe();}
export function renderPush(root){
 const panel=node('section','','notification-settings'),status=node('p','','notification-status'),enable=button('Autoriser les notifications','settings-permission'),tasks=node('input'),goals=node('input'),insights=node('input'),hour=node('select'),quietStart=node('select'),quietEnd=node('select');
 status.setAttribute('role','status');enable.hidden=true;
 const controls=[tasks,goals,insights,hour,quietStart,quietEnd];
 const group=(title)=>{const section=node('section','','notification-section'),card=node('div','','settings-group');section.append(node('h2',title),card);panel.append(section);return card;};
 const row=(card,label,control,detail='')=>{const line=node('label','','notification-row'),copy=node('span','','settings-copy');copy.append(node('strong',label));if(detail)copy.append(node('small',detail));line.append(copy,control);card.append(line);};
 for(const c of [tasks,goals,insights]){c.type='checkbox';c.setAttribute('role','switch');}
 for(const select of [hour,quietStart,quietEnd])for(let h=0;h<24;h++){const o=node('option',String(h).padStart(2,'0')+':00');o.value=String(h);select.append(o);}
 const types=group('Notifications');row(types,'Tâches',tasks);row(types,'Objectifs',goals);row(types,'Recommandations',insights);
 const reminders=group('Rappel quotidien');row(reminders,'Heure du rappel',hour);
 const silence=group('Heures silencieuses');row(silence,'De',quietStart);row(silence,'À',quietEnd);
 panel.append(status,enable);root.append(panel);
 let device=null,busy=false;const uid=currentUser()?.id;const active=()=>panel.isConnected&&currentUser()?.id===uid;
 const lock=state=>{for(const c of controls)c.disabled=state;enable.disabled=state;};
 function display(d){tasks.checked=!!d.tasks;goals.checked=!!d.goals;insights.checked=!!d.insights;hour.value=d.reminder_hour;quietStart.value=d.quiet_start;quietEnd.value=d.quiet_end;}
 display({reminder_hour:8,quiet_start:22,quiet_end:7});lock(true);
 async function refresh(){if(!supported()){status.textContent='Installe l’application sur ton écran d’accueil pour recevoir les notifications.';return;}const reg=await navigator.serviceWorker.getRegistration();const sub=await reg?.pushManager.getSubscription();const d=await findDevice(sub);if(!active())return;device=d;if(d)display(d);const denied=Notification.permission==='denied';enable.hidden=!!d&&!denied||denied;status.textContent=denied?'Autorise les notifications dans les réglages iOS.':d?'':'Autorisation nécessaire sur cet appareil.';lock(!d||denied);enable.disabled=denied;}
 enable.onclick=async()=>{if(busy||!active())return;busy=true;lock(true);try{const permission=await Notification.requestPermission();if(permission!=='granted'){await refresh();return;}const reg=await navigator.serviceWorker.ready;const k=await call('key');if(!active())return;let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(k.publicKey)});if(!active())return;const v=sub.toJSON();if(!await findDevice(sub))await data('personal_push_devices','','POST',{endpoint:sub.endpoint,p256dh:v.keys.p256dh,auth_key:v.keys.auth,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Toronto',tasks:false,goals:false,insights:false});await refresh();}catch{if(active()){status.textContent='Activation non confirmée. Réessaie.';enable.disabled=false;}}finally{busy=false;}};
 async function save(control){if(busy||!device||!active())return;const keys=new Map([[tasks,'tasks'],[goals,'goals'],[insights,'insights'],[hour,'reminder_hour'],[quietStart,'quiet_start'],[quietEnd,'quiet_end']]);const key=keys.get(control),value=control.type==='checkbox'?control.checked:Number(control.value);const next={...device,[key]:value};const h=next.reminder_hour,a=next.quiet_start,b=next.quiet_end;if(a!==b&&(a<b?h>=a&&h<b:h>=a||h<b)){display(device);status.textContent='Le rappel doit être en dehors des heures silencieuses.';return;}busy=true;lock(true);try{const result=await data('personal_push_devices',idQuery(device.id),'PATCH',{[key]:value});if(!result?.length)throw Error();device=result[0];if(active()){display(device);status.textContent='';}}catch{if(active()){display(device);status.textContent='Modification non enregistrée. Réessaie.';}}finally{busy=false;if(active())lock(false);}}
 for(const c of controls)c.onchange=()=>save(c);
 refresh().catch(()=>{if(active())status.textContent='Réglages temporairement indisponibles.';});
}
