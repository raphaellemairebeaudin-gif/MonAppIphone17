import {compressPhoto,safePhoto} from './note-photo.js?v=9.37';
import {renderAssistant} from './message-format.js?v=9.6';
import {converse,perform,readForUser,errorText} from './agent-v9.js?v=10.26';
import {clearLearning} from './local-skills.js?v=9.55';
import {neural,scheduleExam,cancelExam,requestNeuralInstall,clearExams,learningStatus} from './neural.js?v=10.27';
import {originText,modelsForResult} from './response-origin.js?v=9.59';
import {recordRead,recordDialogue,clearNeuralLearning} from './neural-memory.js?v=10.27';
import {closeSemantic} from './semantic.js?v=10.27';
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
import {data} from '../core/data.js?v=10.29';
import {memoryCommand,matchesMemory} from './memory-commands.js?v=9.45';
import {node,idQuery} from '../core/dom.js';
function financeMonthRequest(text){
 const t=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ');
 if(!/\b(bilan|recap(?:itulatif)?|rapport|analyse|resume|depenses|revenus|paies?|finances?|budget|gagne|perdu|economise)\b/.test(t)||!(/\b(financ\w*|budget|depenses|revenus|paies?|transactions|comptes|cartes|argent|debit|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/.test(t)||/\b(bilan|recap(?:itulatif)?)\b/.test(t)))return null;
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'numeric'}).formatToParts(new Date()).map(p=>[p.type,p.value]));let y=Number(parts.year),m=Number(parts.month);
 const months=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
 const matches=months.map((x,i)=>new RegExp('\\b'+x+'\\b').test(t)?i+1:0).filter(Boolean);
 if(matches.length>1)return {error:'Indique un seul mois pour ce bilan.'};
 const year=t.match(/\b(20\d{2})\b/);
 if(matches.length){m=matches[0];if(year)y=Number(year[1]);else if(m>Number(parts.month))y--;}
 else if(/\bmois\s+(?:pass[ee]+|dernier|precedent|anterieur)\b|\bdernier\s+mois\b/.test(t)){m--;if(!m){m=12;y--;}}
 else if(/\b(?:ce mois|mois actuel|mois en cours)\b/.test(t)){if(year)y=Number(year[1]);}
 else if(/\bmois\b/.test(t)&&! /\b(?:annee|semaine|jours|prochain|suivant|entre|depuis)\b/.test(t))return {error:'Quel mois veux-tu analyser ? Par exemple novembre 2026 ou le mois passé.'};
 else if(/\b(bilan|finances?|budget|depenses|revenus|argent)\b/.test(t)){if(year&&Number(year[1])!==y)return {error:'Indique le mois à afficher.'};}else return null;
 if(y>Number(parts.year)||(y===Number(parts.year)&&m>Number(parts.month)))return {error:'Ce mois est dans le futur.'};
 return {date:y+'-'+String(m).padStart(2,'0')+'-01'};
}
async function manualFinanceReport(text){
 const t=text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();const wealth=/\b(patrimoine|fortune|tout mon argent|combien (?:j.ai|je possede) (?:d.argent|au total)|repartition de mes placements)\b/.test(t);const req=financeMonthRequest(text);if(!req&&!wealth)return null;if(!req&&wealth){try{const snapshot=await data('rpc/finance_chat_snapshot','','POST',{});if(!snapshot)throw Error();return {kind:'system',reply:'[FINANCE_WEALTH]'+JSON.stringify(snapshot),proposals:[],reads:[]};}catch{return {kind:'system',reply:'Impossible de lire tes soldes pour le moment.',proposals:[],reads:[]};}}
 if(req.error)return {kind:'system',reply:req.error,proposals:[],reads:[]};
 try{const result=await data('rpc/finance_visual_month','','POST',{p_month:req.date});if(!result||typeof result!=='object')throw Error();const snapshot=await data('rpc/finance_chat_snapshot','','POST',{}).catch(()=>null);const reply='[FINANCE_VISUAL]'+JSON.stringify({...result,snapshot});return {kind:'system',reply,proposals:[],reads:[]};}
 catch{return {kind:'system',reply:'Je ne peux pas accéder au bilan bancaire pour le moment. Réessaie lorsque la connexion est disponible.',proposals:[],reads:[]};}
}
function renderFinanceCoach(b,content){
 if(typeof content!=='string'||!content.startsWith('[FINANCE_COACH]'))return false;
 let x;try{x=JSON.parse(content.slice(content.indexOf(']')+1));}catch{return false;}
 if(!/^[a-f0-9-]{36}$/i.test(x.id||''))return false;
 const money=v=>(Number(v||0)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
 const card=node('section','','finance-glass');card.style.cssText='width:100%;box-sizing:border-box';
 const convenience=x.kind==='convenience',choices=convenience?[['fuel','Essence'],['snack','Collation'],['mixed','Les deux'],['other','Autre']]:[['essential','Nécessaire'],['discretionary','Évitable'],['other','Autre']];
 const heading=()=>node('small','Conseil financier · '+x.day);
 const status=node('small');status.setAttribute('role','status');
 const merchant=String(x.merchant||'ce commerce'),amount=money(x.amount);
 function resolved(value){
  const paid='Tu as dépensé '+amount+' chez '+merchant+'. ';
  const messages={
   discretionary:paid+'Cet achat aurait pu être évité. La prochaine fois, tu pourrais garder cet argent pour tes projets.',
   essential:paid+'Tu en avais besoin. Cette dépense était nécessaire.',
   fuel:paid+'C’était pour faire le plein. Je ne considère pas cet achat comme une dépense à éviter.',
   snack:paid+'C’était une collation. Si tu pouvais t’en passer, apporter une collation de chez toi te permettrait d’économiser la prochaine fois.',
   mixed:paid+'Ce montant comprend de l’essence et une collation. Seule la partie non essentielle pourrait être économisée; je ne connais pas sa valeur.',
   other:paid+'Tu as classé cet achat dans « Autre ». Je ne le considère pas automatiquement comme une économie possible.'
  };
  if(!Object.hasOwn(messages,value))return false;
  const title=node('strong',value==='discretionary'?'Une occasion d’économiser':value==='essential'||value==='fuel'?'Une dépense nécessaire':value==='snack'?'Une collation':value==='mixed'?'Un achat mixte':'Achat classé');
  card.replaceChildren(heading(),title,node('p',messages[value]));
  return true;
 }
 function ask(){
  card.replaceChildren(heading(),node('strong',merchant),node('strong',amount,'finance-big'));
  card.append(node('p',convenience?'C’était de l’essence ou une collation ?':'En avais-tu besoin ?'));
  if(Number(x.count)>0)card.append(node('small',x.count+' achat(s) semblables cette semaine · '+money(x.total)+' (à vérifier)'));
  const actions=node('div','','chat-choices');actions.style.cssText='display:flex;flex-direction:row;flex-wrap:wrap;gap:7px;width:100%;box-sizing:border-box;background:transparent;padding:0';
  for(const [value,label] of choices){const choice=node('button',label,'choice');choice.type='button';choice.style.cssText='flex:1 1 auto;min-width:0;white-space:nowrap;text-align:center;border-style:solid;border-radius:16px;padding:10px 12px;min-height:44px;font-size:14px';choice.onclick=async()=>{for(const child of actions.children)child.disabled=true;status.textContent='';try{const result=await data('finance_purchase_reviews','?id=eq.'+encodeURIComponent(x.id),'PATCH',{classification:value});if(!result?.length||result[0].classification!==value)throw Error();resolved(value);}catch{status.textContent='Enregistrement impossible. Réessaie.';for(const child of actions.children)child.disabled=false;}};actions.append(choice);}
  card.append(actions,status);
 }
 async function load(){card.replaceChildren(heading(),node('small','Vérification…'));try{const rows=await data('finance_purchase_reviews','?select=classification&id=eq.'+encodeURIComponent(x.id)+'&limit=1');if(!card.isConnected)return;if(!rows?.length){card.replaceChildren(heading(),node('p','Cet achat n’est plus disponible.'));return;}if(!resolved(rows[0].classification))ask();}catch{if(!card.isConnected)return;const retry=node('button','Réessayer','choice');retry.type='button';retry.onclick=load;card.replaceChildren(heading(),node('small','Impossible de charger ton choix.'),retry);}}
 b.append(card);void load();return true;
}
function financeChart(parent,entries,title){
 const clean=entries.filter(e=>Number.isFinite(Number(e.amount))&&e.amount!=null);if(!clean.length)return;const box=node('div');box.style.cssText='display:grid;gap:6px;padding:12px 0;border-top:1px solid var(--line)';box.append(node('strong',title));const max=Math.max(1,...clean.map(e=>Math.abs(Number(e.amount))));for(const e of clean){const label=node('div');label.style.cssText='display:flex;justify-content:space-between;gap:6px;font-size:13px';label.append(node('span',e.name),node('strong',(Number(e.amount)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'})));const track=node('div');track.style.cssText='height:7px;background:var(--soft);border-radius:8px;overflow:hidden';const fill=node('div');fill.style.cssText='height:100%;border-radius:8px;width:'+Math.abs(Number(e.amount))/max*100+'%;background:'+e.color;track.append(fill);box.append(label,track);}parent.append(box);
}
function wealthVisual(parent,x){if(!x)return;const cash=v=>(Number(v)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});const box=node('div');box.style.cssText='display:grid;gap:9px;border-top:1px solid var(--line);padding-top:12px';box.append(node('small','Tout mon argent aujourd’hui (estimé)'));const total=node('strong',x.total==null?'—':cash(x.total));total.style.cssText='font-size:28px;color:var(--gold)';box.append(total);const slices=[{name:'Argent en banque',amount:x.assets,color:'#85c69b'},...(x.positions||[]).map((p,i)=>({name:p.name,amount:p.amount,color:['#c6a34f','#9e7b36','#e6c984'][i%3]}))];const sum=slices.reduce((n,p)=>n+Math.max(0,Number(p.amount)),0);if(sum>0){const ring=node('div');let start=0;const stops=slices.map(p=>{const end=start+Math.max(0,Number(p.amount))/sum*100;const segment=p.color+' '+start+'% '+end+'%';start=end;return segment;});ring.style.cssText='width:132px;height:132px;margin:8px auto;border-radius:50%;background:conic-gradient('+stops.join(',')+');display:grid;place-items:center';const inner=node('div');inner.style.cssText='width:86px;height:86px;border-radius:50%;background:var(--surface);display:grid;place-items:center;font-size:12px;text-align:center';inner.append(node('span','Mon argent'));ring.append(inner);box.append(ring);}for(const p of [...slices,{name:'À rembourser',amount:-Number(x.debt),color:'#d98c80'}]){const line=node('div');line.style.cssText='display:flex;align-items:center;gap:8px;font-size:13px';const dot=node('span');dot.style.cssText='width:9px;height:9px;border-radius:50%;flex:none;background:'+p.color;const name=node('span',p.name);name.style.flex='1';line.append(dot,name,node('strong',cash(p.amount)));box.append(line);}box.append(node('small','Placements estimés; les dettes sont soustraites du total.'));parent.append(box);}
function debitChart(parent,x){const points=[{day:x.month,amount:x.debit_start},{day:x.end,amount:x.debit_end}].filter(p=>p.amount!=null&&Number.isFinite(Number(p.amount)));if(points.length<2)return;const box=node('div');box.style.cssText='display:grid;gap:5px;border-top:1px solid var(--line);padding-top:12px';box.append(node('strong','Mon débit pendant le mois'));const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 110');svg.setAttribute('role','img');svg.setAttribute('aria-label','Évolution du débit entre le début et la fin du mois');svg.style.width='100%';const vals=points.map(p=>Number(p.amount)),lo=Math.min(...vals),hi=Math.max(...vals),scale=Math.max(100,hi-lo);const y=v=>85-(v-lo)/scale*65;const line=document.createElementNS(ns,'path');line.setAttribute('d','M 15 '+y(vals[0])+' L 285 '+y(vals[1]));line.setAttribute('stroke',vals[1]>=vals[0]?'#85c69b':'#d98c80');line.setAttribute('stroke-width','3');line.setAttribute('fill','none');svg.append(line);for(const [i,v] of vals.entries()){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',i?285:15);c.setAttribute('cy',y(v));c.setAttribute('r','4');c.setAttribute('fill','var(--gold)');svg.append(c);}box.append(svg);const legend=node('div');legend.style.cssText='display:flex;justify-content:space-between;font-size:12px';for(const [i,v] of vals.entries())legend.append(node('span',(i?'Fin : ':'Début : ')+(v/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'})));box.append(legend);parent.append(box);}
function renderFinancialVisual(b,content){
 if(typeof content!=='string')return false;if(content.startsWith('[FINANCE_WEALTH]')){try{const box=node('section','','finance-glass');wealthVisual(box,JSON.parse(content.slice(content.indexOf(']')+1)));b.append(box);return true;}catch{return false;}}if(!/^\[(?:AUTO_)?FINANCE_VISUAL\]/.test(content))return false;
 let x;try{x=JSON.parse(content.slice(content.indexOf(']')+1));}catch{return false;}
 if(!x||typeof x.month!=='string')return false;
 const cash=v=>(Number(v)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'}),signed=v=>v==null?'—':(Number(v)>0?'+':'')+cash(v);
 const card=node('section','','finance-glass');card.style.cssText='width:100%;box-sizing:border-box;display:grid;gap:12px';
 card.append(node('strong',new Date(x.month+'T12:00:00').toLocaleDateString('fr-CA',{month:'long',year:'numeric'})));
 if(!x.count){card.append(node('p','Aucune transaction disponible pour ce mois.'));b.append(card);return true;}
 const delta=x.debit_start!=null&&x.debit_end!=null?Number(x.debit_end)-Number(x.debit_start):x.debit_delta==null?null:Number(x.debit_delta);
 const nowParts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));const incomplete=String(x.month).slice(0,7)===nowParts.year+'-'+nowParts.month;
 const title=delta==null?'Évolution du débit inconnue':delta>0?'Ton compte débit a augmenté':delta<0?'Ton compte débit a diminué':'Ton compte débit est stable';
 const hero=node('div');hero.append(node('small',title));const amount=node('strong',signed(delta),'finance-big');amount.style.cssText='display:block;font-size:28px;color:'+(delta==null?'var(--muted)':delta<0?'#d98c80':'#85c69b');hero.append(amount);if(incomplete)hero.append(node('small','Mois en cours'));else if(x.debit_start==null||x.debit_end==null)hero.append(node('small','Selon les transactions disponibles'));card.append(hero);debitChart(card,x);
 const row=(label,value,format=cash)=>{const el=node('div');el.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px';const v=node('strong',value==null?'—':format(value));v.style.whiteSpace='nowrap';el.append(node('span',label),v);return el;};
 const spending=Number(x.expense)+Number(x.review),invested=Number(x.invested),income=Number(x.income),other=Number(x.other_in||0),used=spending+invested;
 const main=node('div');main.style.cssText='display:grid;gap:7px;border-top:1px solid var(--line);padding-top:10px';
 main.append(row('Argent reçu',income+other),row('Argent dépensé',spending),row('Mis en placements',invested));
 const bar=node('div');bar.style.cssText='display:flex;height:9px;overflow:hidden;border-radius:9px;background:var(--soft)';const max=Math.max(1,Math.max(0,spending)+Math.max(0,invested),income+other);for(const [n,color] of [[spending,'#d98c80'],[invested,'var(--gold)'],[Math.max(0,income+other-used),'#85c69b']]){const segment=node('div');segment.style.cssText='height:100%;background:'+color+';width:'+Math.max(0,n)/max*100+'%';bar.append(segment);}main.append(bar);card.append(main);financeChart(card,[{name:'Reçu',amount:income+other,color:'#85c69b'},{name:'Dépensé',amount:spending,color:'#d98c80'},{name:'Placements',amount:invested,color:'#c6a34f'},{name:'Gardé après placements',amount:x.surplus,color:Number(x.surplus)>=0?'#85c69b':'#d98c80'}],'Où est allé mon argent ?');
 const result=node('div');result.style.cssText='border-top:1px solid var(--line);padding-top:10px;display:grid;gap:7px';result.append(row('Gagné ou perdu au total*',x.wealth_flow,signed));const remaining=Number(x.budget)-used;result.append(row(remaining<0?'Budget dépassé':'Budget encore disponible',Math.abs(remaining)));if(x.vacation)result.append(node('small','Dont '+cash(x.vacation)+' de paie de vacances.'));card.append(result);
 const advice=node('div');advice.style.cssText='border-left:2px solid var(--gold);padding-left:10px';const saving=Math.max(0,Math.round(Number(x.restaurants||0)*.30));advice.append(node('strong','Mon conseil'));if(saving>0)advice.append(node('p','En réduisant tes restaurants et cafés de 30 %, tu pourrais garder '+cash(saving)+' de plus.'));else advice.append(node('p','Garde tes dépenses essentielles et tes placements en priorité.'));card.append(advice);
 const details=node('details');details.append(node('summary','Voir les détails'));if(x.debit_start!=null)details.append(row('Débit au début',x.debit_start));if(x.debit_end!=null)details.append(row('Débit à la fin',x.debit_end));details.append(row('Resté après placements*',x.surplus,signed),row('Budget prévu',x.budget));if(x.review)details.append(row('Virements à vérifier',x.review));if(other)details.append(row('Autres entrées à vérifier',other));if(x.exceptional)details.append(row('Achats inhabituels',x.exceptional));const label=node('label','Réduire les restaurants et cafés'),slider=node('input'),estimate=node('strong');slider.type='range';slider.min='0';slider.max='60';slider.step='5';slider.value='30';slider.setAttribute('aria-label','Réduction des restaurants et cafés en pourcentage');slider.style.width='100%';const update=()=>estimate.textContent=slider.value+' % : '+cash(Math.round(Number(x.restaurants||0)*Number(slider.value)/100))+' d’économie';slider.oninput=update;update();if(saving>0)details.append(label,slider,estimate);details.append(node('small','* Estimation : placements inclus, sans leurs gains ou pertes de valeur.'));card.append(details);if(x.review||other)card.append(node('small','Montants estimés : certains virements restent à vérifier.'));else card.append(node('small','* Sans les gains ou pertes de tes placements.'));if(x.snapshot)wealthVisual(card,x.snapshot);b.append(card);return true;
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
 const keys=new WeakMap();let seq=0,rendered=new Set(),unread=new Set(),read=new Set(),pending=new Set(),frame=0,timer=0,opened=false,forceOpen=false,positionTimer=0;
 const uid=sessionIdentity()?.uid,seenKey='mon-espace.advice-seen.v1:'+uid,scrollKey='mon-espace.chat-position.v1:'+uid+':'+(threadId||'main');
 const readLocal=(k,fallback)=>{try{return JSON.parse(localStorage.getItem(k)||'null')??fallback;}catch{return fallback;}};
 const writeLocal=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
 const seen=readLocal(seenKey,[]);if(Array.isArray(seen))read=new Set(seen.filter(x=>typeof x==='string'));
 let lastPosition=readLocal(scrollKey,null);
 const keyOf=row=>row.id||(keys.has(row)?keys.get(row):(keys.set(row,'local-'+(++seq)),keys.get(row)));
 const elements=()=>Array.from(log.querySelectorAll('[data-message-key]'));
 const find=key=>elements().find(el=>el.dataset.messageKey===key);
 const bounds=()=>{const r=log.getBoundingClientRect(),head=root.closest('#app')?.querySelector('.topbar')?.getBoundingClientRect();return {top:Math.max(r.top,head?.bottom||r.top)+8,bottom:Math.min(r.bottom,composer.getBoundingClientRect().top-8)};};
 function rememberPosition(){if(!visible()||frame||!opened)return;const {top,bottom}=bounds();if(bottom<=top)return;const el=elements().find(e=>{const r=e.getBoundingClientRect();return r.bottom>top&&r.top<bottom&&!e.dataset.messageKey.startsWith('local-');});if(!el)return;lastPosition={key:el.dataset.messageKey,offset:el.getBoundingClientRect().top-top};writeLocal(scrollKey,lastPosition);}
 function queueRead(){clearTimeout(timer);if(visible()&&unread.size&&!frame)timer=setTimeout(markVisible,450);}
 async function syncRead(id){if(pending.has(id))return;pending.add(id);try{await data('rpc/mark_agent_advice_read','','POST',{p_message:id});}catch{}finally{pending.delete(id);}}
 function markVisible(){if(!visible()||frame)return;const {top,bottom}=bounds();if(bottom<=top)return;let changed=false;for(const id of [...unread]){const el=find(id);if(!el)continue;const r=el.getBoundingClientRect();const visibleStart=Math.min(r.top+Math.min(84,r.height),bottom)-Math.max(r.top,top);if(visibleStart<Math.min(24,r.height))continue;read.add(id);unread.delete(id);el.removeAttribute('data-unread-advice');changed=true;void syncRead(id);}if(changed){writeLocal(seenKey,[...read].slice(-1500));const divider=log.querySelector('[data-new-advice-marker]');if(divider){const first=firstUnread();const el=first&&find(first.id);if(el)log.insertBefore(divider,el);else divider.remove();}}}
 log.addEventListener('scroll',()=>{queueRead();clearTimeout(positionTimer);positionTimer=setTimeout(rememberPosition,150);},{passive:true});
 function position(key,offset=0){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{frame=0;if(!visible())return;const el=key&&find(key);if(el){const target=log.scrollTop+el.getBoundingClientRect().top-bounds().top-offset;log.scrollTo({top:Math.max(0,target),behavior:'instant'});}else if(key===null)log.scrollTo({top:log.scrollHeight,behavior:'instant'});queueRead();rememberPosition();});}
 const firstUnread=()=>saved.find(row=>unread.has(row.id)&&!read.has(row.id));
 function openPosition(){if(!visible()||!ready)return;const first=firstUnread();if(first)position(first.id);else if(!opened){if(lastPosition?.key&&find(lastPosition.key))position(lastPosition.key,Number(lastPosition.offset)||0);else position(null);}else queueRead();opened=true;}
 async function fetchMessages(){const [rows,extra]=await Promise.all([scoped('agent_messages','?select=id,role,content,created_at,has_photo,response_origin,response_models&order=created_at.desc,id.desc&limit=100'),threadId===null?data('rpc/unread_agent_advice','','POST',{}).catch(()=>null):Promise.resolve([])]);if(Array.isArray(extra)){unread=new Set(extra.filter(x=>!read.has(x.id)).map(x=>x.id));for(const row of extra)if(read.has(row.id))void syncRead(row.id);}const all=new Map((rows||[]).map(row=>[row.id,row]));for(const row of extra||[])if(!all.has(row.id))all.set(row.id,row);return [...all.values()].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||String(a.id).localeCompare(String(b.id)));}
 function mood(next){if(visible())setMascotMood(next);}
 function bubble(content,role='assistant',row={}){
 const b=node('div','','bubble '+role);b.dataset.messageKey=keyOf(row);if(unread.has(row.id))b.dataset.unreadAdvice='true';if(role==='assistant'){if(!renderFinancialVisual(b,content)&&!renderFinanceCoach(b,content))renderAssistant(b,content);const label=originText(row.response_origin,row.response_models);if(label)b.append(node('small',label,'answer-origin'));}else{
 const show=(list,container)=>{for(const src of list){const img=node('img','','chat-sent-photo');img.src=src;img.alt='Photo envoyée';container.append(img);}};
 const list=photoList(row).length?photoList(row):photos.get(row.id);
 if(row.has_photo||list?.length){const grid=node('div','','chat-sent-photos');if(list?.length)show(list,grid);else{const open=node('button','Afficher les photos','chat-photo-load');open.type='button';open.onclick=async()=>{open.disabled=true;try{const r=await scoped('agent_messages',idQuery(row.id)+'&select=image_data,image_list&limit=1');const images=photoList(r?.[0]);if(!images.length)throw Error();photos.set(row.id,images);open.remove();show(images,grid);}catch{open.textContent='Réessayer';open.disabled=false;}};grid.append(open);}b.append(grid);}
 b.append(document.createTextNode(content));}log.append(b);}
 function redraw(){if(!active())return;const nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<120,wasWelcome=welcome.isConnected,empty=!saved.length&&!local.length;const top=bounds().top,old=elements().find(el=>el.getBoundingClientRect().bottom>top),oldKey=old?.dataset.messageKey,offset=old?old.getBoundingClientRect().top-top:0;const rows=[...saved,...local],fresh=rows.filter(row=>!rendered.has(keyOf(row))),newAdvice=fresh.find(row=>unread.has(row.id)),newReply=fresh.find(row=>row.role==='assistant'&&!unread.has(row.id)),first=firstUnread();if(wasWelcome&&!empty&&visible())orbitToHeader(emblem);section.classList.toggle('chat-empty',empty);log.replaceChildren();if(empty)log.append(welcome);for(const row of rows){if(row===first){const mark=node('div','Nouveaux conseils');mark.dataset.newAdviceMarker='true';mark.style.cssText='color:var(--gold);font-size:12px;text-align:center;border-top:1px solid var(--line);padding-top:8px';log.append(mark);}bubble(row.content,row.role,row);}rendered=new Set(rows.map(keyOf));if(choices.length){const actions=node('div','','chat-choices');for(const choice of choices){const b=node('button',choice,'choice');b.type='button';b.onclick=()=>{if(!busy&&ready){input.value=choice;resize();form.requestSubmit();}};actions.append(b);}log.append(actions);}if(!visible())return;if(newAdvice&&ready&&!busy)position((first||newAdvice).id);else if(newReply&&busy&&opened)position(keyOf(newReply));else if(oldKey&&find(oldKey))position(oldKey,offset);else if(nearEnd&&opened&&fresh.some(row=>row.role==='user'))position(null);else queueRead();}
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
 function initialize(){if(ready||busy)return;busy=true;load().then(()=>{busy=false;if(active()){ready=true;send.disabled=!canSend();hint();openPosition();flush();if(visible()&&!busy&&!paused)scheduleExam(()=>visible()&&!busy,p=>{if(visible()&&!busy)status.textContent='Examens : '+p.passed+'/'+p.total;});}}).catch(()=>{busy=false;if(active())status.textContent='Historique indisponible. Reviens dans cet espace pour réessayer.';});}initialize();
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

let result=visual.length?null:await manualFinanceReport(text);if(!result&&!visual.length&&/\b(?:apprentissage|examens?|progr[eè]s)\b/i.test(text)&&/\b(?:ton|tes|tu|ia|agent|notre|mod[eè]le)\b/i.test(text)){const p=learningStatus();const server=await data('rpc/agent_server_learning_status','','POST',{}).catch(()=>null);result={kind:'system',reply:'**Mon apprentissage**\n\nExamens réussis : '+p.passed+' / '+p.total+' ('+p.attempted+' effectués).\nExemples retenus : '+p.examples+'.\nConversation simple : '+(p.conversationPassed?'prête':'en préparation')+'.\nMoteur local : '+(!p.webgpu?'WebGPU indisponible':!p.permission?'installation non autorisée':p.loaded||p.everWorked?'a déjà fonctionné':p.lastFailure?'erreur : '+p.lastFailure:'pas encore vérifié')+'.'+(p.previous?'\nAnciens examens réussis : '+p.previous+'.':'')+'\n\nServeur : '+(server?server.runs+' cycles · '+server.examples+' exemples confirmés. Dernier cycle : '+(server.last_run?new Date(server.last_run).toLocaleString('fr-CA',{timeZone:'America/Toronto'}):'—'):'indisponible')+'.\nLe serveur apprend même lorsque la PWA est fermée. Qwen reste optionnel sur l’iPhone.',proposals:[],reads:[]};}if(!result&&!visual.length){const learned=await data('rpc/agent_server_dialogue','','POST',{p_text:text}).catch(()=>null);if(typeof learned==='string'&&learned.trim())result={kind:'reply',local:true,models:['local'],reply:learned,proposals:[],reads:[]};}if(!result)result=await neural(text,recent,visual,options);
if(!result)result=await converse(text,recent,visual);
let notice='';
if(result.error){const message=errorText(result.error,result)+(result.detail?'\n'+result.detail:'');if(['session','sensitive','size','invalid'].includes(result.error)){response=message;reaction='confused';}else{notice='Mode autonome — '+message+'\n\n';status.textContent='Notre modèle local réfléchit…';const localModel=await neural(text,recent,visual,{...options,fallback:true});result=localModel||{local:true,kind:'system',reply:visual.length?'Le modèle local ne sait pas encore analyser les images. Réessaie lorsque le fournisseur est disponible.':'Le modèle local ne peut pas répondre de manière fiable à cette demande pour le moment. Je préfère te le dire plutôt que répondre à partir de mots-clés.',proposals:[],reads:[]};}}
if(!result.error){responseModels=modelsForResult(result);responseOrigin=result.kind==='system'?'system':result.local?'local':['groq','huggingface','openai'].includes(result.provider)?result.provider:'external';response=notice+String(result.reply||'').slice(0,6500);const created=await perform(result,approveInChat,visible,visual,text);if(created)response+='\n\n'+created;if(Array.isArray(result.reads)&&result.reads[0]){const read=await readForUser(result.reads[0],approveInChat,visible);if(read){reply(read);if(!result.local&&!notice&&result.reads.length===1&&!result.proposals?.length&&!result.sources?.length&&/^(?:Lecture privée :|Aucun résultat dans les 30 derniers éléments\.)/.test(read)){await observeRead(text,result.reads[0],visual,identity?.uid);recordRead(text,result.reads[0],identity?.uid,visual);}}}if(result.kind!=='system'&&!result.local&&!notice&&!result.proposals?.length&&!result.reads?.length&&!result.sources?.length&&!visual.length)recordDialogue(text,result.reply,identity?.uid,visual);if(Array.isArray(result.sources)&&result.sources.length)response+='\n\nSources Web :\n'+result.sources.slice(0,5).map(s=>s.title+' — '+s.url).join('\n');reaction=notice?'neutral':'happy';}}catch{responseOrigin='system';responseModels=['system'];reaction='error';response='Je n’ai pas pu terminer cette demande. Vérifie les données avant de réessayer.';}if(active()){try{const replies=await scoped('agent_messages','','POST',{role:'assistant',content:response.slice(0,8000),response_origin:responseOrigin,response_models:responseModels});saved.push(...replies);redraw();}catch{reaction='error';reply(response+'\n\nRéponse non sauvegardée.',responseOrigin,responseModels);}}}
  input.value='';resize();hint();
 }catch{reaction='error';status.textContent='Opération non confirmée. Réessaie. Une suppression peut avoir été partielle.';try{await load();}catch{}}
 finally{busy=false;updatePhoto();input.readOnly=false;resize();mood(reaction);flush();if(!busy&&!paused&&!document.hidden)scheduleExam(()=>visible()&&!busy,p=>{if(visible()&&!busy)status.textContent='Examen de compréhension : '+p.passed+'/'+p.total;});}
 });
 function flush(){if(!visible()||!ready||busy||!queued)return;const text=queued;queued=null;if(input.value.trim()||attachments.length){queued=text;status.textContent='Termine ton message en cours avant de lancer le nouvel objectif.';return;}input.value=text;resize();form.requestSubmit();}
 return {isBusy(){return busy;},suspend(){markVisible();rememberPosition();clearTimeout(timer);clearTimeout(positionTimer);cancelAnimationFrame(frame);frame=0;cancelExam();pendingApproval?.();mood('neutral');},submit(text){queued=text;flush();},resume(){mood(busy?'thinking':'neutral');scheduleResize();if(!ready)initialize();else{forceOpen=true;lastProactiveCheck=0;if(threadId===null)checkProactive();else openPosition();}flush();if(!busy&&!paused)scheduleExam(()=>visible()&&!busy,p=>{if(visible()&&!busy)status.textContent='Examens : '+p.passed+'/'+p.total;});},showAdvice(){forceOpen=true;lastProactiveCheck=0;if(ready)checkProactive();else initialize();}};
}
function normalizeTerm(text){return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.!?]+$/,'').trim();}
