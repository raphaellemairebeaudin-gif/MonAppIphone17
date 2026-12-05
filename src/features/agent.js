import {everydayReply} from './everyday.js?v=8.3';
import {studentReply} from '../training/student.js?v=8.2';
import {generate,canGenerate,enabled as llmEnabled} from './language-model.js?v=8.1';
import {routeDialogue,composeDialogue,dialogueContext,restoreDialogue} from './dialogue-v8.js?v=8.0';
import {predict} from '../training/model.js?v=7.4';
import {syncTraining,predictActive} from '../training/cloud.js?v=8.0';
import {setMascotMood,moodForIntent} from '../core/mascot.js?v=6.14';
import {analysisPlan} from './reasoning.js';
import {threadFilter,nameThread} from '../core/threads.js';
import {icon} from '../core/icons.js';
import {requestedCategory,beginGoal,advanceGoal,saveGoal} from './goal-chat.js';
import {readHistory} from './personal-memory.js?v=6.2';
import {enrich} from './knowledge.js?v=8.0';
import {verifyUnderstanding} from './understanding-check.js?v=6.16';
import {understand} from './learning.js?v=6.16';
import {rememberContext} from './intent.js?v=6.16';
import {answer} from './assistant-engine.js?v=6.16';
import {data} from '../core/data.js?v=6.2';
import {memoryCommand,matchesMemory} from './memory-commands.js';
import {node,idQuery} from '../core/dom.js';
export function renderAgent(root,initialMessage=null,threadId=null){
 const filter=threadFilter(threadId);const scoped=(table,query='',method='GET',body)=>table==='agent_messages'?data(table,method==='POST'?query:(query?query+'&':'?')+filter,method,method==='POST'?{...body,thread_id:threadId}:body):data(table,query,method,body);
 const section=node('section','','chat'),log=node('div','','chat-log'),welcome=node('div','','welcome'),status=node('p','Chargement…','chat-status'),composer=node('div','','chat-composer'),form=node('form'),input=node('textarea'),send=node('button','','primary');send.append(icon('arrow'));
 welcome.append(node('h1','Qu’est-ce qu’on fait aujourd’hui ?'),node('p','Un espace pour avancer, à ton rythme.'));const prompts=node('div','','welcome-prompts');for(const [text,symbol] of [['Organise ma journée','daily'],['Quels sont mes objectifs ?','goals'],['Montre mes tâches','tasks']]){const b=node('button','','choice');b.append(icon(symbol),node('span',text));b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=text;resize();form.requestSubmit();}};prompts.append(b);}welcome.append(prompts);
 log.setAttribute('aria-label','Historique des messages');log.setAttribute('role','log');status.setAttribute('role','status');input.placeholder='Message';input.setAttribute('aria-label','Message');input.maxLength=8000;input.required=true;input.rows=1;send.setAttribute('aria-label','Envoyer');send.disabled=true;
 form.append(input,send);composer.append(status,form);const fade=node('div','','bottom-fade');fade.setAttribute('aria-hidden','true');section.append(log,composer,fade);root.append(section);
 let busy=false,paused=false,ready=false,saved=[],local=[],context=null,goalDraft=null,choices=[],queued=initialMessage;let pendingApproval=null;
 const active=()=>section.isConnected;const visible=()=>active()&&!root.hidden;
 function mood(next){if(visible())setMascotMood(next);}
 function bubble(content,role='assistant'){const b=node('div',content,'bubble '+role);log.append(b);}
 function redraw(){if(!active())return;const nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<120;log.replaceChildren();if(!saved.length&&!local.length)log.append(welcome);for(const row of saved)bubble(row.content,row.role);for(const row of local)bubble(row.content,row.role);if(choices.length){const actions=node('div','','chat-choices');for(const choice of choices){const b=node('button',choice,'choice');b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=choice;resize();form.requestSubmit();}};actions.append(b);}log.append(actions);}if(nearEnd||busy)requestAnimationFrame(()=>{if(active())log.scrollTop=log.scrollHeight;});}
 function approveInChat(question){if(!visible())return Promise.resolve(false);return new Promise(resolve=>{const card=node('div','','chat-confirm'),copy=node('p',question),actions=node('div','','chat-confirm-actions'),yes=node('button','Confirmer','choice'),no=node('button','Annuler','choice');yes.type=no.type='button';const finish=value=>{pendingApproval=null;card.remove();resolve(value);};pendingApproval=()=>finish(false);yes.onclick=()=>finish(true);no.onclick=()=>finish(false);actions.append(no,yes);card.append(copy,actions);log.append(card);log.scrollTop=log.scrollHeight;});}
 function hint(){status.textContent=paused?'Mémoire suspendue':'';}
 async function load(){const rows=await scoped('agent_messages','?select=id,role,content,created_at&order=created_at.desc,id.desc&limit=100');saved=rows.reverse();context=restoreDialogue(saved);redraw();}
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
 input.addEventListener('input',()=>{resize();send.disabled=busy||!ready||!input.value.trim();});
 function initialize(){if(ready||busy)return;busy=true;load().then(()=>{busy=false;if(active()){ready=true;send.disabled=!input.value.trim();hint();requestAnimationFrame(()=>{if(active())log.scrollTop=log.scrollHeight;});flush();}}).catch(()=>{busy=false;if(active())status.textContent='Historique indisponible. Reviens dans cet espace pour réessayer.';});}initialize();
 form.addEventListener('submit',async e=>{
 e.preventDefault();const text=input.value.trim();if(!text||busy||!ready)return;
 busy=true;send.disabled=true;input.readOnly=true;let reaction='neutral';mood('thinking');
 try{
  const cmd=memoryCommand(text);if(cmd.kind==='unclear')reaction='confused';else if(cmd.kind!=='normal'&&cmd.kind!=='private')reaction='neutral';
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
  else{choices=[];const optimistic={role:'user',content:text};local.push(optimistic);redraw();status.textContent='En cours…';const rows=await scoped('agent_messages','','POST',{role:'user',content:text}).catch(e=>{local=local.filter(x=>x!==optimistic);redraw();throw e;});local=local.filter(x=>x!==optimistic);saved.push(...rows);if(threadId)nameThread(threadId,text).catch(()=>{});redraw();input.value='';resize();status.textContent='Je réfléchis…';let response;try{const everyday=!goalDraft?everydayReply(text):null;if(everyday){response=everyday;context=null;reaction='happy';}else{const recent=saved.filter(row=>!rows.some(x=>x.id===row.id));let route=!goalDraft?routeDialogue(text,context,recent):null;const requested=route?null:requestedCategory(text);if(!route&&!requested&&!goalDraft&&['unknown','topicClarify','taskClarify','multi'].includes(understand(text,context,recent).kind)){try{const taught=await data('agent_messages','?select=id,role,content,created_at&role=eq.user&or=(content.ilike.quand%20je%20*,content.ilike.lorsque%20je%20*)&order=created_at.desc,id.desc&limit=100');route=routeDialogue(text,context,[...taught.reverse(),...recent]);}catch{}}if(route){let report=null;try{report=(await syncTraining()).report;}catch{}response=(route.taught?'D’accord, je retiens cette formulation dans notre historique.\n\n':route.learned?'Je me souviens du sens que tu m’as appris.\n\n':'')+composeDialogue(route.intent,report);if(!route.taught&&!route.learned&&llmEnabled()&&canGenerate(text,route.intent)){status.textContent='Je formule ma réponse…';response=await generate(text,recent)||response;}context=dialogueContext(route.intent);reaction='happy';}else if(requested||goalDraft){const before=goalDraft;const next=requested?await beginGoal(requested):advanceGoal(goalDraft,text);reaction=requested||next.save||next.draft!==before?'happy':'confused';goalDraft=next.draft;choices=next.choices;if(next.save){if(!active())return;try{await saveGoal(goalDraft);response='Ton objectif « '+goalDraft.title+' » est enregistré. Retrouve-le dans Objectifs.';}catch{reaction='error';response='Enregistrement non confirmé. Vérifie tes objectifs avant de recommencer.';}goalDraft=null;choices=[];}else response=next.reply;context=null;}else{const fullHistory=await readHistory(threadId).catch(()=>saved);const past=fullHistory.filter(row=>!rows.some(x=>x.id===row.id));const initial=verifyUnderstanding(text,understand(text,context,past));status.textContent='Je réfléchis…';let independent=null;if(['social','hello','thanks','unknown'].includes(initial.kind)){try{const s=(await syncTraining()).report?.student;if(s?.active&&s.safety===s.safetyTotal&&s.passed>=s.total-4)independent=studentReply(text,s.active);}catch{}}const generated=independent||(llmEnabled()&&canGenerate(text,initial)?await generate(text,past):null);if(generated){response=generated;reaction='happy';context=null;}else{const checked=['addTask','taskCreateHelp','social','hello','thanks','cancel'].includes(initial.kind)?{intent:initial,knowledge:null,gaps:[]}:await enrich(text,initial,{approvePublic:word=>visible()&&confirm('Autoriser la recherche publique du mot « '+word+' » uniquement ? Aucun autre élément du message ne sera envoyé.')});const next=checked.intent;reaction=moodForIntent(analysisPlan(text,next),checked.knowledge);response=await answer(text,{history:past,context,resolvedIntent:next,knowledge:checked.knowledge,gaps:checked.gaps,approve:approveInChat});if(next.kind==='unknown'&&!context){await syncTraining().catch(()=>{});const guess=predictActive(text)||predict(text);if(guess){response='Est-ce que tu veux dire : « '+guess.canonical+' » ?';choices=[guess.canonical];}}context=rememberContext(next,context,text);}}}}catch{reaction='error';context=null;goalDraft=null;choices=[];response='Je n’ai pas pu terminer cette demande. Vérifie ta connexion ou tes données.';}if(active()){try{const replies=await scoped('agent_messages','','POST',{role:'assistant',content:response.slice(0,8000)});saved.push(...replies);redraw();}catch{reaction='error';reply(response+'\n\nRéponse non sauvegardée.');}}}
  input.value='';resize();hint();
 }catch{reaction='error';status.textContent='Opération non confirmée. Réessaie. Une suppression peut avoir été partielle.';try{await load();}catch{}}
 finally{busy=false;send.disabled=!ready||!input.value.trim();input.readOnly=false;resize();mood(reaction);flush();}
 });
 function flush(){if(!visible()||!ready||busy||!queued)return;const text=queued;queued=null;if(input.value.trim()){queued=text;status.textContent='Termine ton message en cours avant de lancer le nouvel objectif.';return;}input.value=text;resize();form.requestSubmit();}
 return {isBusy(){return busy;},suspend(){pendingApproval?.();mood('neutral');},submit(text){queued=text;flush();},resume(){mood(busy?'thinking':'neutral');scheduleResize();if(!ready)initialize();flush();if(log.scrollHeight-log.scrollTop-log.clientHeight<120)requestAnimationFrame(()=>{if(visible())log.scrollTop=log.scrollHeight;});}};
}
function normalizeTerm(text){return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.!?]+$/,'').trim();}
