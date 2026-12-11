import {compressPhoto,safePhoto} from './note-photo.js?v=9.37';
import {renderAssistant} from './message-format.js?v=9.6';
import {converse,perform,readForUser,errorText} from './agent-v9.js?v=9.57';
import {clearLearning} from './local-skills.js?v=9.55';
import {neural,scheduleExam,cancelExam,requestNeuralInstall,clearExams} from './neural.js?v=9.59';
import {originText,modelsForResult} from './response-origin.js?v=9.59';
import {recordRead,recordDialogue,clearNeuralLearning} from './neural-memory.js?v=9.57';
import {closeSemantic} from './semantic.js?v=9.57';
import {observeRead,clearLanguageLearning} from './language-learning.js?v=9.55';
import {sessionIdentity} from '../core/auth.js';
import {everydayReply} from './everyday.js?v=8.3';
import {setMascotMood,moodForIntent,orbitToHeader} from '../core/identity.js?v=10.8';
import {analysisPlan} from './reasoning.js';
import {threadFilter,nameThread} from '../core/threads.js';
import {icon} from '../core/icons.js';
import {verifyUnderstanding} from './understanding-check.js?v=6.16';
import {understand} from './learning.js?v=6.16';
import {answer} from './assistant-engine.js?v=6.16';
import {data} from '../core/data.js?v=10.25';
import {memoryCommand,matchesMemory} from './memory-commands.js?v=9.45';
import {node,idQuery} from '../core/dom.js';
function financeMonthRequest(text){
 const t=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ');
 if(!/\b(bilan|recap(?:itulatif)?|rapport|analyse|resume|depenses|revenus|paies?|finances?)\b/.test(t)||!(/\b(financ\w*|budget|depenses|revenus|paies?|transactions|comptes|cartes)\b/.test(t)||/\b(bilan|recap(?:itulatif)?)\b/.test(t)&&/\bmois\b/.test(t)))return null;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'numeric'}).formatToParts(new Date()).map(p=>[p.type,p.value]));let y=Number(parts.year),m=Number(parts.month);
 const months=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
 const matches=months.map((x,i)=>new RegExp('\\b'+x+'\\b').test(t)?i+1:0).filter(Boolean);
 if(matches.length>1)return {error:'Indique un seul mois pour ce bilan.'};
 const year=t.match(/\b(20\d{2})\b/);
 if(matches.length){m=matches[0];if(year)y=Number(year[1]);else if(m>Number(parts.month))y--;}
 else if(/\bmois\s+(?:pass[ee]+|dernier|precedent|anterieur)\b|\bdernier\s+mois\b/.test(t)){m--;if(!m){m=12;y--;}}
 else if(/\b(?:ce mois|mois actuel|mois en cours)\b/.test(t)){if(year)y=Number(year[1]);}
 else if(/\bmois\b/.test(t)&&! /\b(?:annee|semaine|jours|prochain|suivant|entre|depuis)\b/.test(t))return {error:'Quel mois veux-tu analyser ? Par exemple novembre 2026 ou le mois passé.'};
 else return null;
 if(y>Number(parts.year)||(y===Number(parts.year)&&m>Number(parts.month)))return {error:'Ce mois est dans le futur.'};
 return {date:y+'-'+String(m).padStart(2,'0')+'-01'};
}
async function manualFinanceReport(text){
 const req=financeMonthRequest(text);if(!req)return null;
 if(req.error)return {kind:'system',reply:req.error,proposals:[],reads:[]};
 try{const result=await data('rpc/finance_visual_month','','POST',{p_month:req.date});if(!result||typeof result!=='object')throw Error();const reply='[FINANCE_VISUAL]'+JSON.stringify(result);return {kind:'system',reply,proposals:[],reads:[]};}
 catch{return {kind:'system',reply:'Je ne peux pas accéder au bilan bancaire pour le moment. Réessaie lorsque la connexion est disponible.',proposals:[],reads:[]};}
}
function renderFinanceCoach(b,content){
 if(typeof content!=='string'||!content.startsWith('[FINANCE_COACH]'))return false;
 let x;try{x=JSON.parse(content.slice(content.indexOf(']')+1));}catch{return false;}
 if(!/^[a-f0-9-]{36}$/i.test(x.id||''))return false;
 const money=v=>(Number(v||0)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
 const card=node('section','','finance-glass');card.style.cssText='width:100%;box-sizing:border-box';
 card.append(node('small','Conseil financier · '+x.day),node('strong',x.merchant),node('strong',money(x.amount),'finance-big'));
 const convenience=x.kind==='convenience';
 card.append(node('p',convenience?'Était-ce de l’essence, une collation ou autre chose ? Je ne vois pas le détail du reçu.':x.confirmed>0?'Cette habitude se répète. Vérifie si cet achat est nécessaire pour tes objectifs.':'Cet achat était-il nécessaire ou pourrais-tu l’éviter la prochaine fois ?'));
 card.append(node('small',x.count+' achat(s) similaires en 7 jours · '+money(x.total)+' (à vérifier)'));
 const actions=node('div','','chat-choices'),status=node('small');const choices=convenience?[['fuel','Essence'],['snack','Collation'],['mixed','Les deux'],['other','Autre']]:[['essential','Nécessaire'],['discretionary','Évitable'],['other','Autre']];
 function show(value){for(const child of actions.children)child.setAttribute('aria-pressed',String(child.dataset.value===value));status.textContent=value==='fuel'||value==='essential'?'Dépense nécessaire : je ne la compterai pas dans les prochains conseils similaires.':value==='snack'||value==='discretionary'?'Enregistré. Essaie de protéger ton surplus lors du prochain achat.':value==='mixed'?'Enregistré. Je ne peux pas séparer les montants sans reçu.':value?'Enregistré.':'';}
 for(const [value,label] of choices){const choice=node('button',label,'choice');choice.type='button';choice.dataset.value=value;choice.onclick=async()=>{for(const child of actions.children)child.disabled=true;try{const result=await data('finance_purchase_reviews','?id=eq.'+encodeURIComponent(x.id),'PATCH',{classification:value});if(!result?.length)throw Error();show(value);}catch{status.textContent='Enregistrement impossible. Réessaie.';}finally{for(const child of actions.children)child.disabled=false;}};actions.append(choice);}
 card.append(actions,status);b.append(card);data('finance_purchase_reviews','?select=classification&id=eq.'+encodeURIComponent(x.id)+'&limit=1').then(rows=>{if(card.isConnected)show(rows?.[0]?.classification);}).catch(()=>{});return true;
}
function renderFinancialVisual(b,content){
 if(typeof content!=='string'||!/^\[(?:AUTO_)?FINANCE_VISUAL\]/.test(content))return false;
 let x;try{x=JSON.parse(content.slice(content.indexOf(']')+1));}catch{return false;}
 if(!x||typeof x.month!=='string')return false;
 const cash=v=>(Number(v||0)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
 const card=node('section','','finance-glass');card.style.width='100%';card.style.boxSizing='border-box';
 card.append(node('strong','Bilan · '+new Date(x.month+'T12:00:00').toLocaleDateString('fr-CA',{month:'long',year:'numeric'})));
 if(!x.count){card.append(node('p','Aucune transaction disponible.'));b.append(card);return true;}
 const vals=[['Revenus identifiés',x.income],['Autres entrées à vérifier',x.other_in],['Dépenses nettes',x.expense],['Placements',x.invested],['Virements à confirmer',x.review]];
 const max=Math.max(1,...vals.map(v=>Math.abs(Number(v[1]))));
 for(const [label,value] of vals){const line=node('div','','finance-metric');line.append(node('small',label),node('strong',cash(value)));const track=node('div');track.style.cssText='height:7px;border-radius:8px;background:#8883;overflow:hidden;margin:3px 0 9px';const bar=node('div');bar.style.cssText='height:100%;border-radius:8px;background:#c6a34f;width:'+Math.min(100,Math.abs(Number(value))/max*100)+'%';track.append(bar);card.append(line,track);}
 const items=[['Surplus après cotisations (estimé)',x.surplus],['Enrichissement hors marchés (estimé)',x.wealth_flow],['Budget restant (3 000 $)',Number(x.budget)-Number(x.expense)-Number(x.invested)-Number(x.review)],['Variation du débit'+(x.debit_start!=null&&x.debit_end!=null?(x.debit_source==='live'?' · solde actualisé':' · soldes de clôture'):' · mouvements classés'),x.debit_start!=null&&x.debit_end!=null?Number(x.debit_end)-Number(x.debit_start):x.debit_delta]];
 for(const [label,value] of items){const line=node('div','','finance-metric');const strong=node('strong',value==null?'—':cash(value));strong.style.color=Number(value)<0?'#d98c80':'#85c69b';line.append(node('small',label),strong);card.append(line);}
 if(x.debit_start!=null)card.append(node('small','Débit au départ : '+cash(x.debit_start)));
 if(x.debit_end!=null)card.append(node('small','Débit à la fin : '+cash(x.debit_end)));
 if(x.vacation)card.append(node('small','Paie de vacances incluse : '+cash(x.vacation)));
 if(x.exceptional)card.append(node('small','Achats exceptionnels identifiés : '+cash(x.exceptional)+(x.source==='statement'?' (nets)':' (avant crédits)')));
 const plan=node('details');plan.append(node('summary','Plan d’économie'));const amount=node('strong');const slider=node('input');slider.type='range';slider.min='0';slider.max='60';slider.step='5';slider.value='30';const update=()=>amount.textContent=slider.value+' % de restaurants/cafés : '+cash(Number(x.restaurants)*Number(slider.value)/100)+' à conserver';slider.oninput=update;update();plan.append(amount,slider,node('p','Priorité : dépenses essentielles, cotisations, puis surplus au débit.'));card.append(plan);
 card.append(node('small','Données des relevés ou transactions bancaires comptabilisées. Virements sortants inclus provisoirement. Hors variations de marché.'));b.append(card);return true;
}
export function renderAgent(root,initialMessage=null,threadId=null){
 const filter=threadFilter(threadId);const scoped=(table,query='',method='GET',body)=>table==='agent_messages'?data(table,method==='POST'?query:(query?query+'&':'?')+filter,method,method==='POST'?{...body,thread_id:threadId}:body):data(table,query,method,body);
 const section=node('section','','chat'),log=node('div','','chat-log'),welcome=node('div','','welcome'),status=node('p','','chat-status'),composer=node('div','','chat-composer'),form=node('form'),input=node('textarea'),send=node('button','','primary');send.append(icon('arrow'));
 const emblem=node('agent-mascot','','welcome-symbol');emblem.setAttribute('aria-hidden','true');welcome.append(emblem,node('h1','Bonjour.'),node('p','Que faisons-nous aujourd’hui ?'));const prompts=node('div','','welcome-prompts');for(const [text,symbol] of [['Organise ma journée','daily'],['Quels sont mes objectifs ?','goals'],['Montre mes tâches','tasks']]){const b=node('button','','choice');b.append(icon(symbol),node('span',text));b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=text;resize();form.requestSubmit();}};prompts.append(b);}welcome.append(prompts);
 log.setAttribute('aria-label','Historique des messages');log.setAttribute('role','log');status.setAttribute('role','status');input.placeholder='Écris à ton agent…';input.setAttribute('aria-label','Message');input.maxLength=8000;input.required=false;input.rows=1;send.setAttribute('aria-label','Envoyer');send.disabled=true;
 const plus=node('button','','chat-attach'),preview=node('div','','chat-photo-preview');plus.type='button';plus.setAttribute('aria-label','Ajouter une photo');plus.append(icon('plus'));preview.hidden=true;
 form.append(plus,input,send);composer.append(status,preview,form);const fade=node('div','','bottom-fade');fade.setAttribute('aria-hidden','true');section.append(log,composer,fade);root.append(section);
 let busy=false,paused=false,ready=false,saved=[],local=[],context=null,goalDraft=null,choices=[],queued=initialMessage;let pendingApproval=null,attachments=[],preparing=false,photoEpoch=0;const photos=new Map();const MAX_PHOTOS=3;
 const photoList=row=>Array.isArray(row?.image_list)&&row.image_list.length?row.image_list.filter(safePhoto):safePhoto(row?.image_data)?[row.image_data]:[];
 const active=()=>section.isConnected;const visible=()=>active()&&!root.hidden&&!document.hidden&&!root.closest('#app')?.inert&&!root.closest('.drawer-open');
 const keys=new WeakMap();let seq=0,rendered=new Set(),unread=new Set(),read=new Set(),pending=new Set(),frame=0,timer=0,opened=false,forceOpen=false;
 const keyOf=row=>row.id||(keys.has(row)?keys.get(row):(keys.set(row,'local-'+(++seq)),keys.get(row)));
 const elements=()=>Array.from(log.querySelectorAll('[data-message-key]'));
 const find=key=>elements().find(el=>el.dataset.messageKey===key);
 const bounds=()=>{const r=log.getBoundingClientRect(),css=getComputedStyle(log);return {top:r.top+(parseFloat(css.paddingTop)||0),bottom:Math.min(r.bottom,composer.getBoundingClientRect().top-8)};};
 function queueRead(){clearTimeout(timer);if(visible()&&unread.size&&!frame)timer=setTimeout(markVisible,850);}
 async function markVisible(){if(!visible()||frame)return;const {top,bottom}=bounds();if(bottom<=top)return;for(const id of [...unread]){const el=find(id);if(!el||pending.has(id))continue;const r=el.getBoundingClientRect();if(r.top<top-12||r.top+Math.min(40,r.height)>bottom)continue;pending.add(id);try{if(await data('rpc/mark_agent_advice_read','','POST',{p_message:id})===true){read.add(id);unread.delete(id);el.removeAttribute('data-unread-advice');}}catch{}finally{pending.delete(id);}}}
 log.addEventListener('scroll',queueRead,{passive:true});
 function position(key,offset=0){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;if(!visible())return;const el=key&&find(key);if(el)log.scrollTop+=el.getBoundingClientRect().top-bounds().top-offset;else if(key===null)log.scrollTop=log.scrollHeight;queueRead();});}
 const firstUnread=()=>saved.find(row=>unread.has(row.id));
 function openPosition(){if(!visible()||!ready)return;const first=firstUnread();if(first)position(first.id);else if(!opened)position(null);else queueRead();opened=true;}
 async function fetchMessages(){const [rows,extra]=await Promise.all([scoped('agent_messages','?select=id,role,content,created_at,has_photo,response_origin,response_models&order=created_at.desc,id.desc&limit=100'),threadId===null?data('rpc/unread_agent_advice','','POST',{}).catch(()=>null):Promise.resolve([])]);if(Array.isArray(extra))unread=new Set(extra.filter(x=>!read.has(x.id)).map(x=>x.id));const all=new Map((rows||[]).map(row=>[row.id,row]));for(const row of extra||[])if(!all.has(row.id))all.set(row.id,row);return [...all.values()].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||String(a.id).localeCompare(String(b.id)));}
 function mood(next){if(visible())setMascotMood(next);}
 function bubble(content,role='assistant',row={}){
 const b=node('div','','bubble '+role);b.dataset.messageKey=keyOf(row);if(unread.has(row.id))b.dataset.unreadAdvice='true';if(role==='assistant'){if(!renderFinancialVisual(b,content)&&!renderFinanceCoach(b,content))renderAssistant(b,content);const label=originText(row.response_origin,row.response_models);if(label)b.append(node('small',label,'answer-origin'));}else{
 const show=(list,container)=>{for(const src of list){const img=node('img','','chat-sent-photo');img.src=src;img.alt='Photo envoyée';container.append(img);}};
 const list=photoList(row).length?photoList(row):photos.get(row.id);
 if(row.has_photo||list?.length){const grid=node('div','','chat-sent-photos');if(list?.length)show(list,grid);else{const open=node('button','Afficher les photos','chat-photo-load');open.type='button';open.onclick=async()=>{open.disabled=true;try{const r=await scoped('agent_messages',idQuery(row.id)+'&select=image_data,image_list&limit=1');const images=photoList(r?.[0]);if(!images.length)throw Error();photos.set(row.id,images);open.remove();show(images,grid);}catch{open.textContent='Réessayer';open.disabled=false;}};grid.append(open);}b.append(grid);}
 b.append(document.createTextNode(content));}log.append(b);}
 function redraw(){if(!active())return;const nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<120,wasWelcome=welcome.isConnected,empty=!saved.length&&!local.length;const top=bounds().top,old=elements().find(el=>el.getBoundingClientRect().bottom>top),oldKey=old?.dataset.messageKey,offset=old?old.getBoundingClientRect().top-top:0;const rows=[...saved,...local],fresh=rows.filter(row=>!rendered.has(keyOf(row))),newAdvice=fresh.find(row=>unread.has(row.id)),newReply=fresh.find(row=>row.role==='assistant'&&!unread.has(row.id)),first=firstUnread();if(wasWelcome&&!empty&&visible())orbitToHeader(emblem);section.classList.toggle('chat-empty',empty);log.replaceChildren();if(empty)log.append(welcome);for(const row of rows){if(row===first){const mark=node('div','Nouveaux conseils');mark.style.cssText='color:var(--gold);font-size:12px;text-align:center;border-top:1px solid var(--line);padding-top:8px';log.append(mark);}bubble(row.content,row.role,row);}rendered=new Set(rows.map(keyOf));if(choices.length){const actions=node('div','','chat-choices');for(const choice of choices){const b=node('button',choice,'choice');b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=choice;resize();form.requestSubmit();}};actions.append(b);}log.append(actions);}if(!visible())return;if(newAdvice&&ready&&!busy)position((first||newAdvice).id);else if(newReply&&busy&&opened)position(keyOf(newReply));else if(oldKey&&find(oldKey))position(oldKey,offset);else if(nearEnd&&opened&&fresh.some(row=>row.role==='user'))position(null);else queueRead();}
 function approveInChat(question){if(!visible())return Promise.resolve(false);return new Promise(resolve=>{const card=node('div','','chat-confirm'),copy=node('p',question),actions=node('div','','chat-confirm-actions'),yes=node('button','Confirmer','choice'),no=node('button','Annuler','choice');yes.type=no.type='button';const finish=value=>{pendingApproval=null;card.remove();resolve(value);};pendingApproval=()=>finish(false);yes.onclick=()=>finish(true);no.onclick=()=>finish(false);actions.append(no,yes);card.append(copy,actions);log.append(card);log.scrollTop=log.scrollHeight;});}
 function canSend(){return !busy&&ready&&!preparing&&(!!input.value.trim()||attachments.length>0);}
 function updatePhoto(){preview.replaceChildren();preview.hidden=!attachments.length;for(const [i,src] of attachments.entries()){const tile=node('div','','chat-photo-tile'),img=node('img');img.src=src;img.alt='Photo '+(i+1)+' à envoyer';const remove=node('button','×','chat-photo-remove');remove.type='button';remove.disabled=busy||preparing;remove.setAttribute('aria-label','Retirer la photo '+(i+1));remove.onclick=()=>{attachments.splice(i,1);updatePhoto();};tile.append(img,remove);preview.append(tile);}send.disabled=!canSend();plus.disabled=busy||preparing||attachments.length>=MAX_PHOTOS;scheduleResize();}
 plus.onclick=()=>{if(busy||preparing||attachments.length>=MAX_PHOTOS)return;const picker=node('input');picker.type='file';picker.accept='image/*';picker.multiple=true;picker.hidden=true;form.append(picker);const epoch=++photoEpoch;picker.addEventListener('cancel',()=>picker.remove(),{once:true});picker.addEventListener('change',async()=>{const files=Array.from(picker.files||[]);picker.remove();if(!files.length||!active())return;const remaining=MAX_PHOTOS-attachments.length;if(files.length>remaining){status.textContent='Maximum 3 photos par message. Tu peux encore en choisir '+remaining+'.';return;}preparing=true;updatePhoto();status.textContent='Préparation des photos…';let failed=0;try{const next=[];for(const file of files){try{next.push(await compressPhoto(file));}catch{failed++;}if(!active()||epoch!==photoEpoch)return;}attachments.push(...next);}finally{preparing=false;if(active()){updatePhoto();status.textContent=failed?failed+' photo(s) non ajoutée(s). Essaie un autre fichier.':'';}}},{once:true});picker.click();};
 function hint(){status.textContent=paused?'Mémoire suspendue':'';}
 async function load(){saved=await fetchMessages();context=null;redraw();}
 async function allRows(table){const rows=[];for(let offset=0;;offset+=500){const page=await data(table,'?select=id,content&order=id.asc&limit=500&offset='+offset);rows.push(...page);if(page.length<500)return rows;}}
 async function forgetMatching(term){clearLearning();clearLanguageLearning();clearNeuralLearning();clearExams();closeSemantic();const tables=['agent_messages','agent_memory'];let count=0;for(const table of tables){const rows=await allRows(table);for(const row of rows){if(matchesMemory(row.content,term)){await data(table,idQuery(row.id),'DELETE');count++;}}}local=local.filter(row=>!matchesMemory(row.content,term));return count;}
 function reply(content,origin='system',models=[]){local.push({role:'assistant',content,response_origin:origin,response_models:models});redraw();}
 function resize(){
 if(!visible()||!input.clientWidth)return;
 const near=log.scrollHeight-log.scrollTop-log.clientHeight<120;
 const previousHeight=input.getBoundingClientRect().height;
 // Keep a single row for the plus, text and send button at all text lengths.
 // Measure with zero height so deleting text shrinks the composer immediately.
 input.style.height='0px';
 const measured=input.scrollHeight;
 const max=Math.max(56,Math.min(154,Math.floor((window.visualViewport?.height||window.innerHeight)*.32)));
 const height=Math.min(max,Math.max(36,measured));
 form.classList.toggle('composer-expanded',height>44);
 input.style.height=height+'px';
 input.style.overflowY=measured>max?'auto':'hidden';
 if(near&&Math.abs(previousHeight-height)>1&&document.activeElement===input&&!frame)requestAnimationFrame(()=>{if(visible()&&document.activeElement===input&&!frame)log.scrollTop=log.scrollHeight;});
}
 let resizeFrame=0;
 function scheduleResize(){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(resize);}
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!active()){observer.disconnect();return;}const height=Math.ceil(composer.getBoundingClientRect().height);if(height>0)log.style.setProperty('--composer-height',height+'px');}):null;
 observer?.observe(composer);
 input.addEventListener('focus',()=>requestAnimationFrame(()=>{if(visible())log.scrollTop=log.scrollHeight;}));
 scheduleResize();
 input.addEventListener('input',()=>{resize();send.disabled=!canSend();});
 let proactiveLoading=false,lastProactiveCheck=0;
 async function checkProactive(){
  if(threadId!==null||!visible()||document.hidden||!ready||busy||paused||proactiveLoading||Date.now()-lastProactiveCheck<30000)return;
  proactiveLoading=true;lastProactiveCheck=Date.now();const identity=sessionIdentity();
  try{
   const rows=await fetchMessages();
   const current=sessionIdentity();if(!visible()||busy||paused||!identity||!current||identity.uid!==current.uid||identity.generation!==current.generation)return;
   const next=rows;if(JSON.stringify(next.map(r=>r.id))!==JSON.stringify(saved.map(r=>r.id))){saved=next;context=null;redraw();}if(forceOpen){forceOpen=false;openPosition();}else queueRead();
  }catch{}finally{proactiveLoading=false;}
 }
 const proactiveTimer=setInterval(()=>{if(!active()){clearInterval(proactiveTimer);return;}checkProactive();},60000);
 function initialize(){if(ready||busy)return;busy=true;load().then(()=>{busy=false;if(active()){ready=true;send.disabled=!canSend();hint();openPosition();flush();}}).catch(()=>{busy=false;if(active())status.textContent='Historique indisponible. Reviens dans cet espace pour réessayer.';});}initialize();
 form.addEventListener('submit',async e=>{
 e.preventDefault();const text=input.value.trim()||(attachments.length?'Analyse ces photos.':'');if(!canSend())return;const images=attachments.slice();
 cancelExam();busy=true;send.disabled=true;input.readOnly=true;let reaction='neutral';mood('thinking');
 try{
  const cmd=memoryCommand(text);if(images.length&&(cmd.kind!=='normal'||paused)){status.textContent=paused?'La mémoire est suspendue dans cette discussion. Réactive-la avant d’envoyer des photos.':'Cette demande ressemble à une commande mémoire. Retire les photos ou reformule la commande.';return;}if(cmd.kind==='unclear')reaction='confused';else if(cmd.kind!=='normal'&&cmd.kind!=='private')reaction='neutral';
  if(cmd.kind!=='normal'){context=null;goalDraft=null;choices=[];}
  if(cmd.kind==='conversation'){
   if(!await approveInChat('Supprimer tout l’historique de cette conversation ? Tes souvenirs enregistrés, notes et tâches restent intacts.'))return;
   clearNeuralLearning();closeSemantic();await scoped('agent_messages','?id=not.is.null','DELETE');local=[];saved=[];context=null;goalDraft=null;choices=[];queued=null;redraw();
  }else if(cmd.kind==='all'){
   if(!await approveInChat('Supprimer définitivement tous les messages de toutes les discussions et souvenirs de ton agent ? Tes notes et tâches restent intactes.'))return;
   clearLearning();clearLanguageLearning();clearNeuralLearning();clearExams();closeSemantic();await data('agent_messages','?id=not.is.null','DELETE');await data('agent_memory','?id=not.is.null','DELETE');local=[];context=null;await load();reply('Historique et souvenirs supprimés.');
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
  }else if(cmd.kind==='private'||paused&&cmd.kind==='normal'){local.push({role:'user',content:cmd.content});redraw();const privateReply=await neural(cmd.content,[],[],{fallback:true,privateMode:true,approve:approveInChat,active:visible,progress:t=>{if(visible())status.textContent=t;}});reply(privateReply?.reply||'Le modèle local ne peut pas répondre à ce message privé actuellement. Rien n’a été envoyé au modèle externe.',privateReply?'local':'system',modelsForResult(privateReply));
  }else if(cmd.kind==='unclear'){reply('Pour protéger ta confidentialité, ce message n’a pas été enregistré. Utilise « Oublie : texte », « Ne retiens pas : texte », « Oublie ça » ou « Ne retiens rien ».');}
  else{choices=[];const optimistic={role:'user',content:text,...(images.length?{image_data:images[0],image_list:images,has_photo:true}:{})};local.push(optimistic);redraw();position(null);status.textContent='En cours…';const rows=await scoped('agent_messages','','POST',{role:'user',content:text,...(images.length?{image_data:images[0],image_list:images}:{})}).catch(e=>{local=local.filter(x=>x!==optimistic);redraw();throw e;});local=local.filter(x=>x!==optimistic);for(const row of rows){if(images.length){photos.set(row.id,images);row.has_photo=true;}delete row.image_data;delete row.image_list;}saved.push(...rows);attachments=[];updatePhoto();if(threadId)nameThread(threadId,text).catch(()=>{});redraw();input.value='';resize();status.textContent='Je réfléchis…';let response,responseOrigin='system',responseModels=['system'];try{const recent=saved.filter(row=>!rows.some(x=>x.id===row.id));let visual=images;if(!visual.length&&/\b(?:photos?|images?|captures?|celle-ci|celle-la|celles-ci|celles-la)\b/i.test(text)){const previous=recent.slice().reverse().find(r=>r.has_photo);if(previous){visual=photos.get(previous.id)||[];if(!visual.length){const rr=await scoped('agent_messages',idQuery(previous.id)+'&select=image_data,image_list&limit=1');visual=photoList(rr?.[0]);if(visual.length)photos.set(previous.id,visual);}}}
const identity=sessionIdentity();const options={approve:approveInChat,active:visible,progress:t=>{if(visible())status.textContent=t;}};
if(!visual.length&&!financeMonthRequest(text))await requestNeuralInstall(approveInChat);
let result=visual.length?null:await manualFinanceReport(text);if(!result)result=await neural(text,recent,visual,options);
if(!result)result=await converse(text,recent,visual);
let notice='';
if(result.error){const message=errorText(result.error,result)+(result.detail?'\n'+result.detail:'');if(['session','sensitive','size','invalid'].includes(result.error)){response=message;reaction='confused';}else{notice='Mode autonome — '+message+'\n\n';status.textContent='Notre modèle local réfléchit…';const localModel=await neural(text,recent,visual,{...options,fallback:true});result=localModel||{local:true,kind:'system',reply:visual.length?'Le modèle local ne sait pas encore analyser les images. Réessaie lorsque le fournisseur est disponible.':'Le modèle local ne peut pas répondre de manière fiable à cette demande pour le moment. Je préfère te le dire plutôt que répondre à partir de mots-clés.',proposals:[],reads:[]};}}
if(!result.error){responseModels=modelsForResult(result);responseOrigin=result.kind==='system'?'system':result.local?'local':['groq','huggingface','openai'].includes(result.provider)?result.provider:'external';response=notice+String(result.reply||'').slice(0,6500);const created=await perform(result,approveInChat,visible,visual,text);if(created)response+='\n\n'+created;if(Array.isArray(result.reads)&&result.reads[0]){const read=await readForUser(result.reads[0],approveInChat,visible);if(read){reply(read);if(!result.local&&!notice&&result.reads.length===1&&!result.proposals?.length&&!result.sources?.length&&/^(?:Lecture privée :|Aucun résultat dans les 30 derniers éléments\.)/.test(read)){await observeRead(text,result.reads[0],visual,identity?.uid);recordRead(text,result.reads[0],identity?.uid,visual);}}}if(result.kind!=='system'&&!result.local&&!notice&&!result.proposals?.length&&!result.reads?.length&&!result.sources?.length&&!visual.length)recordDialogue(text,result.reply,identity?.uid,visual);if(Array.isArray(result.sources)&&result.sources.length)response+='\n\nSources Web :\n'+result.sources.slice(0,5).map(s=>s.title+' — '+s.url).join('\n');reaction=notice?'neutral':'happy';}}catch{responseOrigin='system';responseModels=['system'];reaction='error';response='Je n’ai pas pu terminer cette demande. Vérifie les données avant de réessayer.';}if(active()){try{const replies=await scoped('agent_messages','','POST',{role:'assistant',content:response.slice(0,8000),response_origin:responseOrigin,response_models:responseModels});saved.push(...replies);redraw();}catch{reaction='error';reply(response+'\n\nRéponse non sauvegardée.',responseOrigin,responseModels);}}}
  input.value='';resize();hint();
 }catch{reaction='error';status.textContent='Opération non confirmée. Réessaie. Une suppression peut avoir été partielle.';try{await load();}catch{}}
 finally{busy=false;updatePhoto();input.readOnly=false;resize();mood(reaction);flush();if(!busy&&!paused&&!document.hidden)scheduleExam(()=>visible()&&!busy,p=>{if(visible()&&!busy)status.textContent='Examen de compréhension : '+p.passed+'/'+p.total;});}
 });
 function flush(){if(!visible()||!ready||busy||!queued)return;const text=queued;queued=null;if(input.value.trim()||attachments.length){queued=text;status.textContent='Termine ton message en cours avant de lancer le nouvel objectif.';return;}input.value=text;resize();form.requestSubmit();}
 return {isBusy(){return busy;},suspend(){pendingApproval?.();mood('neutral');},submit(text){queued=text;flush();},resume(){mood(busy?'thinking':'neutral');scheduleResize();if(!ready)initialize();else{openPosition();forceOpen=true;lastProactiveCheck=0;checkProactive();}flush();},showAdvice(){forceOpen=true;lastProactiveCheck=0;openPosition();checkProactive();}};
}
function normalizeTerm(text){return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.!?]+$/,'').trim();}
