import {compressPhoto,safePhoto} from './note-photo.js?v=9.37';
import {renderAssistant} from './message-format.js?v=9.6';
import {converse,perform,readForUser,errorText,enabled as v9Enabled} from './agent-v9.js?v=9.42';
import {everydayReply} from './everyday.js?v=8.3';
import {setMascotMood,moodForIntent} from '../core/mascot.js?v=6.14';
import {analysisPlan} from './reasoning.js';
import {threadFilter,nameThread} from '../core/threads.js';
import {icon} from '../core/icons.js';
import {verifyUnderstanding} from './understanding-check.js?v=6.16';
import {understand} from './learning.js?v=6.16';
import {answer} from './assistant-engine.js?v=6.16';
import {data} from '../core/data.js?v=6.2';
import {memoryCommand,matchesMemory} from './memory-commands.js';
import {node,idQuery} from '../core/dom.js';
export function renderAgent(root,initialMessage=null,threadId=null){
 const filter=threadFilter(threadId);const scoped=(table,query='',method='GET',body)=>table==='agent_messages'?data(table,method==='POST'?query:(query?query+'&':'?')+filter,method,method==='POST'?{...body,thread_id:threadId}:body):data(table,query,method,body);
 const section=node('section','','chat'),log=node('div','','chat-log'),welcome=node('div','','welcome'),status=node('p','Chargement…','chat-status'),composer=node('div','','chat-composer'),form=node('form'),input=node('textarea'),send=node('button','','primary');send.append(icon('arrow'));
 welcome.append(node('h1','Qu’est-ce qu’on fait aujourd’hui ?'),node('p','Un espace pour avancer, à ton rythme.'));const prompts=node('div','','welcome-prompts');for(const [text,symbol] of [['Organise ma journée','daily'],['Quels sont mes objectifs ?','goals'],['Montre mes tâches','tasks']]){const b=node('button','','choice');b.append(icon(symbol),node('span',text));b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=text;resize();form.requestSubmit();}};prompts.append(b);}welcome.append(prompts);
 log.setAttribute('aria-label','Historique des messages');log.setAttribute('role','log');status.setAttribute('role','status');input.placeholder='Message';input.setAttribute('aria-label','Message');input.maxLength=8000;input.required=false;input.rows=1;send.setAttribute('aria-label','Envoyer');send.disabled=true;
 const plus=node('button','','chat-attach'),preview=node('div','','chat-photo-preview');plus.type='button';plus.setAttribute('aria-label','Ajouter une photo');plus.append(icon('plus'));preview.hidden=true;
 form.append(plus,input,send);composer.append(status,preview,form);const fade=node('div','','bottom-fade');fade.setAttribute('aria-hidden','true');section.append(log,composer,fade);root.append(section);
 let busy=false,paused=false,ready=false,saved=[],local=[],context=null,goalDraft=null,choices=[],queued=initialMessage;let pendingApproval=null,attachment=null,preparing=false,photoEpoch=0;const photos=new Map();
 const active=()=>section.isConnected;const visible=()=>active()&&!root.hidden;
 function mood(next){if(visible())setMascotMood(next);}
 function bubble(content,role='assistant',row={}){const b=node('div','','bubble '+role);if(role==='assistant')renderAssistant(b,content);else{if(row.has_photo||row.image_data){const src=safePhoto(row.image_data)||photos.get(row.id);const image=node('img','','chat-sent-photo');image.alt='Photo envoyée';if(src)image.src=src;else{const open=node('button','Afficher la photo','chat-photo-load');open.type='button';open.onclick=async()=>{open.disabled=true;try{const r=await scoped('agent_messages',idQuery(row.id)+'&select=image_data&limit=1');const v=safePhoto(r?.[0]?.image_data);if(!v)throw Error();photos.set(row.id,v);image.src=v;open.replaceWith(image);}catch{open.textContent='Réessayer';open.disabled=false;}};b.append(open);}if(src)b.append(image);}b.append(document.createTextNode(content));}log.append(b);}
 function redraw(){if(!active())return;const nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<120;log.replaceChildren();if(!saved.length&&!local.length)log.append(welcome);for(const row of saved)bubble(row.content,row.role,row);for(const row of local)bubble(row.content,row.role,row);if(choices.length){const actions=node('div','','chat-choices');for(const choice of choices){const b=node('button',choice,'choice');b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=choice;resize();form.requestSubmit();}};actions.append(b);}log.append(actions);}if(nearEnd||busy)requestAnimationFrame(()=>{if(active())log.scrollTop=log.scrollHeight;});}
 function approveInChat(question){if(!visible())return Promise.resolve(false);return new Promise(resolve=>{const card=node('div','','chat-confirm'),copy=node('p',question),actions=node('div','','chat-confirm-actions'),yes=node('button','Confirmer','choice'),no=node('button','Annuler','choice');yes.type=no.type='button';const finish=value=>{pendingApproval=null;card.remove();resolve(value);};pendingApproval=()=>finish(false);yes.onclick=()=>finish(true);no.onclick=()=>finish(false);actions.append(no,yes);card.append(copy,actions);log.append(card);log.scrollTop=log.scrollHeight;});}
 function canSend(){return !busy&&ready&&!preparing&&(!!input.value.trim()||!!attachment);}
 function updatePhoto(){preview.replaceChildren();preview.hidden=!attachment;if(attachment){const img=node('img');img.src=attachment;img.alt='Photo à envoyer';const remove=node('button','×','chat-photo-remove');remove.type='button';remove.setAttribute('aria-label','Retirer la photo');remove.onclick=()=>{attachment=null;updatePhoto();};preview.append(img,remove);}send.disabled=!canSend();plus.disabled=busy||preparing;scheduleResize();}
 plus.onclick=()=>{if(busy||preparing)return;const picker=node('input');picker.type='file';picker.accept='image/*';picker.hidden=true;form.append(picker);const epoch=++photoEpoch;picker.addEventListener('cancel',()=>picker.remove(),{once:true});picker.addEventListener('change',async()=>{const file=picker.files?.[0];picker.remove();if(!file||!active())return;preparing=true;updatePhoto();status.textContent='Préparation de la photo…';try{const src=await compressPhoto(file);if(active()&&epoch===photoEpoch)attachment=src;}catch(e){status.textContent=e.message||'Photo indisponible.';}finally{preparing=false;if(active()){updatePhoto();if(attachment)hint();}}},{once:true});picker.click();};
 function hint(){status.textContent=paused?'Mémoire suspendue':'';}
 async function load(){const rows=await scoped('agent_messages','?select=id,role,content,created_at,has_photo&order=created_at.desc,id.desc&limit=100');saved=rows.reverse();context=null;redraw();}
 async function allRows(table){const rows=[];for(let offset=0;;offset+=500){const page=await data(table,'?select=id,content&order=id.asc&limit=500&offset='+offset);rows.push(...page);if(page.length<500)return rows;}}
 async function forgetMatching(term){const tables=['agent_messages','agent_memory'];let count=0;for(const table of tables){const rows=await allRows(table);for(const row of rows){if(matchesMemory(row.content,term)){await data(table,idQuery(row.id),'DELETE');count++;}}}local=local.filter(row=>!matchesMemory(row.content,term));return count;}
 function reply(content){local.push({role:'assistant',content});redraw();}
 function resize(){
 if(!visible()||!input.clientWidth)return;
 const near=log.scrollHeight-log.scrollTop-log.clientHeight<120;const previousHeight=input.getBoundingClientRect().height;const wasExpanded=form.classList.contains('composer-expanded');
 form.classList.remove('composer-expanded');
 input.style.height='0px';
 const singleHeight=input.scrollHeight;
 const expanded=singleHeight>44||input.value.includes('\n');
 form.classList.toggle('composer-expanded',expanded);
 const measured=input.scrollHeight;
 const max=Math.max(66,Math.min(176,Math.floor((window.visualViewport?.height||window.innerHeight)*.34)));
 const height=Math.min(max,Math.max(42,measured));
 input.style.height=height+'px';
 input.style.overflowY=measured>max?'auto':'hidden';
 if(near&&(Math.abs(previousHeight-height)>1||wasExpanded!==expanded)&&!root.closest('.drawer-open'))requestAnimationFrame(()=>{if(visible()&&!root.closest('.drawer-open'))log.scrollTop=log.scrollHeight;});
}
 let resizeFrame=0;
 function scheduleResize(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize);}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!active()){observer.disconnect();return;}const height=Math.ceil(composer.getBoundingClientRect().height);if(height>0)log.style.setProperty('--composer-height',height+'px');}):null;
 observer?.observe(composer);
 input.addEventListener('focus',()=>requestAnimationFrame(()=>{if(visible())log.scrollTop=log.scrollHeight;}));
 scheduleResize();
 input.addEventListener('input',()=>{resize();send.disabled=!canSend();});
 function initialize(){if(ready||busy)return;busy=true;load().then(()=>{busy=false;if(active()){ready=true;send.disabled=!canSend();hint();requestAnimationFrame(()=>{if(active())log.scrollTop=log.scrollHeight;});flush();}}).catch(()=>{busy=false;if(active())status.textContent='Historique indisponible. Reviens dans cet espace pour réessayer.';});}initialize();
 form.addEventListener('submit',async e=>{
 e.preventDefault();const text=input.value.trim()||(attachment?'Analyse cette photo.':'');if(!canSend())return;const image=attachment;
 busy=true;send.disabled=true;input.readOnly=true;let reaction='neutral';mood('thinking');
 try{
  const cmd=memoryCommand(text);if(image&&(cmd.kind!=='normal'||paused)){status.textContent='Les photos ne sont pas envoyées en mode privé ou avec une commande mémoire.';return;}if(image&&!v9Enabled()){status.textContent='Autorise le moteur dans Paramètres → Intelligence avant d’envoyer une photo.';return;}if(cmd.kind==='unclear')reaction='confused';else if(cmd.kind!=='normal'&&cmd.kind!=='private')reaction='neutral';
  if(cmd.kind!=='normal'){context=null;goalDraft=null;choices=[];}
  if(cmd.kind==='conversation'){
   if(!await approveInChat('Supprimer tout l’historique de cette conversation ? Tes souvenirs enregistrés, notes et tâches restent intacts.'))return;
   await scoped('agent_messages','?id=not.is.null','DELETE');local=[];saved=[];context=null;goalDraft=null;choices=[];queued=null;redraw();
  }else if(cmd.kind==='all'){
   if(!await approveInChat('Supprimer définitivement tous les messages de toutes les discussions et souvenirs de ton agent ? Tes notes et tâches restent intactes.'))return;
   await data('agent_messages','?id=not.is.null','DELETE');await data('agent_memory','?id=not.is.null','DELETE');local=[];context=null;await load();reply('Historique et souvenirs supprimés.');
  }else if(cmd.kind==='last'){
   const last=saved.slice().reverse().find(row=>row.role==='user');
   if(local.some(row=>row.role==='user')){const i=local.findLastIndex(row=>row.role==='user');local.splice(i,1);reply('Message temporaire retiré.');}
   else if(last){await forgetMatching(last.content);await load();reply('Dernier message et copies textuelles correspondantes supprimés.');}
   else reply('Aucun message à oublier.');
  }else if(cmd.kind==='match'){
   if(!normalizeTerm(cmd.term)){reply('Indique le texte précis à oublier.');}
   else if(confirm('Supprimer les messages et souvenirs contenant ce texte ?')){const count=await forgetMatching(cmd.term);await load();reply(count?count+' élément(s) supprimé(s).':'Aucun souvenir enregistré correspondant.');}
   else return;
  }else if(cmd.kind==='pause'){paused=true;reply('Mémoire suspendue dans ce chat. Les nouveaux messages resteront temporaires.');
  }else if(cmd.kind==='resume'){paused=false;reply('Mémoire automatique réactivée.');
  }else if(cmd.kind==='private'||paused&&cmd.kind==='normal'){local.push({role:'user',content:cmd.content});redraw();const privateIntent=analysisPlan(cmd.content,verifyUnderstanding(cmd.content,understand(cmd.content,null,[])));reaction=moodForIntent(privateIntent);reply(everydayReply(cmd.content)||await answer(cmd.content,{privateMode:true,resolvedIntent:privateIntent}));
  }else if(cmd.kind==='unclear'){reply('Pour protéger ta confidentialité, ce message n’a pas été enregistré. Utilise « Oublie : texte », « Ne retiens pas : texte », « Oublie ça » ou « Ne retiens rien ».');}
  else{choices=[];const optimistic={role:'user',content:text,...(image?{image_data:image,has_photo:true}:{})};local.push(optimistic);redraw();status.textContent='En cours…';const rows=await scoped('agent_messages','','POST',{role:'user',content:text,...(image?{image_data:image}:{})}).catch(e=>{local=local.filter(x=>x!==optimistic);redraw();throw e;});local=local.filter(x=>x!==optimistic);for(const row of rows){if(image){photos.set(row.id,image);row.has_photo=true;}delete row.image_data;}saved.push(...rows);attachment=null;updatePhoto();if(threadId)nameThread(threadId,text).catch(()=>{});redraw();input.value='';resize();status.textContent='Je réfléchis…';let response;try{const recent=saved.filter(row=>!rows.some(x=>x.id===row.id));const live=everydayReply(text);if(v9Enabled()){status.textContent='Je réfléchis…';let visual=image;if(!visual&&/\b(?:photo|image|capture|celle-ci|celle-la)\b/i.test(text)){const previous=recent.slice().reverse().find(r=>r.has_photo);if(previous){visual=photos.get(previous.id);if(!visual){const rr=await scoped('agent_messages',idQuery(previous.id)+'&select=image_data&limit=1');visual=safePhoto(rr?.[0]?.image_data);if(visual)photos.set(previous.id,visual);}}}const result=await converse(text,recent,visual);if(result.error){response=(visual?'':live)||errorText(result.error)+(result.detail?'\n'+result.detail:'');reaction='confused';}else{response=String(result.reply||'').slice(0,6500);const created=await perform(result,approveInChat,visible,visual);if(created)response+='\n\n'+created;if(Array.isArray(result.reads)&&result.reads[0]){const read=await readForUser(result.reads[0],approveInChat,visible);if(read)reply(read);}if(Array.isArray(result.sources)&&result.sources.length)response+='\n\nSources Web :\n'+result.sources.slice(0,5).map(s=>s.title+' — '+s.url).join('\n');reaction='happy';}}else{response=live||errorText('consent');reaction=live?'happy':'neutral';}}catch{reaction='error';response='Je n’ai pas pu terminer cette demande. Vérifie les données avant de réessayer.';}if(active()){try{const replies=await scoped('agent_messages','','POST',{role:'assistant',content:response.slice(0,8000)});saved.push(...replies);redraw();}catch{reaction='error';reply(response+'\n\nRéponse non sauvegardée.');}}}
  input.value='';resize();hint();
 }catch{reaction='error';status.textContent='Opération non confirmée. Réessaie. Une suppression peut avoir été partielle.';try{await load();}catch{}}
 finally{busy=false;updatePhoto();input.readOnly=false;resize();mood(reaction);flush();}
 });
 function flush(){if(!visible()||!ready||busy||!queued)return;const text=queued;queued=null;if(input.value.trim()||attachment){queued=text;status.textContent='Termine ton message en cours avant de lancer le nouvel objectif.';return;}input.value=text;resize();form.requestSubmit();}
 return {isBusy(){return busy;},suspend(){pendingApproval?.();mood('neutral');},submit(text){queued=text;flush();},resume(){mood(busy?'thinking':'neutral');scheduleResize();if(!ready)initialize();flush();if(log.scrollHeight-log.scrollTop-log.clientHeight<120)requestAnimationFrame(()=>{if(visible())log.scrollTop=log.scrollHeight;});}};
}
function normalizeTerm(text){return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.!?]+$/,'').trim();}
