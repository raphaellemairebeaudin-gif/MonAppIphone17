import {node,button} from '../core/dom.js';
import {icon} from '../core/icons.js?v=9.64';
import {financeSnapshot,money,accountLabels,totals,transactionAmount,transactionKind,allVisibleFinanceTransactions,chartRange,aggregateFinanceHistory,accountHistory} from './finance-store.js?v=10.15';
const date=v=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('fr-CA',{day:'numeric',month:'short',year:'numeric'}):'—';
const heading=(title,action)=>{const h=node('div','','finance-heading');h.append(node('h2',title));if(action)h.append(action);return h;};
const metric=(title,value)=>{const n=node('div','','finance-metric');n.append(node('small',title),node('strong',value));return n;};
const section=()=>node('section','','finance-glass');
const accountKey=a=>JSON.stringify([a.connection_id,a.account_id]);
export function renderFinance(root,{settings,budget,goals}={}){
 const box=node('section','','finance-screen'),overview=node('div'),accounts=node('div'),status=node('p','','finance-status');status.setAttribute('role','status');
 const head=node('h1','Finances','v10-title');
 const manage=button('Gérer','finance-link');manage.onclick=settings;const flow=node('section','','finance-flow'),range=node('div','','finance-period');let chartPeriod='all',flowRevision=0,flowHistory=null,historyLoad=null,chartSignature=null;const flowPending=true;for(const [v,label] of [['week','Semaine'],['month','Mois'],['year','Année'],['all','Tout']]){const b=button(label);b.dataset.period=v;b.setAttribute('aria-pressed',String(v===chartPeriod));b.onclick=()=>{chartPeriod=v;drawFlow();};range.append(b);}const titleRow=node('div','','finance-title-row');titleRow.append(head);box.append(titleRow,overview,range,flow,status,heading('Mes comptes et cartes',manage),accounts);root.append(box);
 let snapshot=null,revision=0,lastLoad=0,loading=null,mode='main',visibilityDirty=false;
 function drawOverview(){overview.replaceChildren();const card=section();card.classList.add('finance-overview');const groups=totals(snapshot.accounts);
 if(!groups.length){card.append(node('small','Solde des comptes'),node('strong','—','finance-big'),node('p',snapshot.connections.length?'Aucun solde affiché pour le moment.':'Connecte ton institution pour afficher tes soldes.'));if(!snapshot.connections.length){const b=button('Connecteurs','finance-link');b.onclick=settings;card.append(b);}}
 else for(const g of groups){if((g.assetsKnown||g.debtKnown)&&!g.missing&&!snapshot.partial){card.append(node('small','Solde net · '+g.currency),node('strong',money(g.assets-g.debt,g.currency),'finance-big'));}const amounts=node('div','','finance-metrics');amounts.append(metric('Avoirs · '+g.currency,g.assetsKnown?money(g.assets,g.currency):'—'),metric('Dettes · '+g.currency,g.debtKnown?money(g.debt,g.currency):'—'));card.append(amounts);if(g.missing)card.append(node('small','Certains soldes sont indisponibles.'));}
 if(snapshot.connections.some(x=>x.status!=='connected'))card.append(node('small','Une connexion est à vérifier.'));
 overview.append(card);}
 async function drawFlow(){
 const rev=++flowRevision,snap=snapshot;for(const b of range.children)b.setAttribute('aria-pressed',String(b.dataset.period===chartPeriod));
 if(!snap)return;
 if(!snap.accounts.length){chartSignature=null;flow.replaceChildren(node('p','Sélectionne les comptes à afficher dans tes connecteurs.'));return;}
 if(snap.partial){chartSignature=null;flow.replaceChildren(node('p','Certaines données sont indisponibles. Réessaie en rouvrant Finances.'));return;}
 
 try{
 if(!flowHistory){if(!historyLoad||historyLoad.snapshot!==snap){const job={snapshot:snap};job.promise=allVisibleFinanceTransactions(snap,()=>box.isConnected&&snapshot===snap);historyLoad=job;}const result=await historyLoad.promise;if(snapshot!==snap||!box.isConnected)return;if(result!==null)flowHistory=result;}
 if(rev!==flowRevision||!flowHistory||!box.isConnected)return;
 const todayParts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());const part=k=>todayParts.find(x=>x.type===k).value;const today=[part('year'),part('month'),part('day')].join('-');
 const first=flowHistory.map(t=>t.occurred_on).filter(x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)).sort()[0];const [start,end]=chartRange(chartPeriod,today,first);
 const groups=aggregateFinanceHistory(flowHistory,snap.accounts,{start,end,includePending:flowPending});const signature=JSON.stringify([chartPeriod,start,end,groups]);if(chartSignature===signature&&flow.hasChildNodes())return;const nextChart=document.createDocumentFragment();
 if(!groups.length){flow.replaceChildren(node('p','Aucune transaction enregistrée dans cette période.'));chartSignature=signature;return;}
 for(const g of groups){
 const chart=node('div','','finance-chart-card'),top=node('div','','finance-chart-top');top.append(node('small','Mouvements nets · '+g.currency),node('strong',money(g.net,g.currency),'finance-chart-value finance-big'));chart.append(top);
 if(g.points.length&&g.count>g.transfers+g.unknown){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 124');svg.setAttribute('role','img');svg.setAttribute('aria-label','Évolution quotidienne des mouvements nets de tous les comptes sélectionnés, de '+date(start)+' à '+date(end));
 const vals=g.points.map(p=>p.value),low=Math.min(...vals),high=Math.max(...vals),span=high-low||1,dx=i=>8+304*i/Math.max(1,g.points.length-1),dy=v=>104-(v-low)*92/span;
 const line=document.createElementNS(ns,'path');line.setAttribute('d','M8 '+dy(0)+' H312');line.setAttribute('stroke','var(--line)');line.setAttribute('stroke-dasharray','4 4');line.setAttribute('fill','none');svg.append(line);
 const points=g.points.map((p,i)=>(i?'L':'M')+dx(i).toFixed(2)+' '+dy(p.value).toFixed(2)).join(' ');
 const path=document.createElementNS(ns,'path');path.setAttribute('d',points);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.6');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');svg.append(path);
 const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',dx(g.points.length-1));dot.setAttribute('cy',dy(g.net));dot.setAttribute('r','3.5');dot.setAttribute('fill','currentColor');svg.append(dot);
 const labels=node('div','','finance-chart-dates');labels.append(node('small',date(start)),node('small',date(end)));chart.append(svg,labels);
 const cursor=node('input','','finance-chart-cursor');cursor.type='range';cursor.min='0';cursor.max=String(g.points.length-1);cursor.value=cursor.max;cursor.setAttribute('aria-label','Consulter les mouvements par date');const value=node('small',date(end)+' · '+money(g.net,g.currency),'finance-chart-value');cursor.oninput=()=>{const i=Number(cursor.value),p=g.points[i];dot.setAttribute('cx',dx(i));dot.setAttribute('cy',dy(p.value));value.textContent=date(p.date)+' · '+money(p.value,g.currency);};value.hidden=true;cursor.hidden=true;svg.style.touchAction='pan-y';function inspect(e){const r=svg.getBoundingClientRect();if(!r.width)return;const i=Math.max(0,Math.min(g.points.length-1,Math.round(((e.clientX-r.left)/r.width*320-8)/304*(g.points.length-1))));cursor.value=String(i);cursor.oninput();value.hidden=false;}svg.addEventListener('pointerdown',inspect);svg.addEventListener('pointermove',e=>{if(e.buttons===1)inspect(e);});svg.addEventListener('pointerup',inspect);svg.tabIndex=0;svg.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();cursor.value=String(Math.max(0,Math.min(g.points.length-1,Number(cursor.value)+(e.key==='ArrowLeft'?-1:1))));cursor.oninput();value.hidden=false;});chart.append(value);
 }else chart.append(node('p','Aucun mouvement de revenu ou de dépense classé.'));
 const m=node('div','','finance-metrics');m.append(metric('Revenus',money(g.income,g.currency)),metric('Dépenses',money(g.expense,g.currency)));chart.append(m);nextChart.append(chart);}flow.replaceChildren(nextChart);chartSignature=signature;
 
 }catch{if(rev===flowRevision){historyLoad=null;if(!flow.hasChildNodes())flow.replaceChildren(node('p','Historique temporairement indisponible. Réessaie en rouvrant Finances.'));}}
 }
 let detail=null,detailRevision=0,detailKey=null;
 function closeAccount(){detailRevision++;detail?.remove();detail=null;detailKey=null;box.hidden=false;mode='main';const page=root.closest('#page');if(page)page.scrollTop=accountScroll;}
 let accountScroll=0;
 async function openAccount(a){
  if(!snapshot?.accounts.some(x=>accountKey(x)===accountKey(a)))return;
  const page=root.closest('#page');accountScroll=page?.scrollTop||0;mode='account';detailKey=accountKey(a);box.hidden=true;detail?.remove();
  const panel=node('section','','finance-account-page');detail=panel;root.append(panel);if(page)page.scrollTop=0;
  const back=button('Retour','finance-detail-back');back.prepend(icon('back'));back.onclick=closeAccount;
  const title=node('h1',a.name,'v10-title'),sub=node('small',(accountLabels[a.account_type]||'Compte')+(a.mask?' · •••• '+a.mask:''));
  const balance=node('div','','finance-detail-balance');balance.append(node('small',['credit','loan'].includes(a.account_type)?'Montant dû':'Solde'),node('strong',money(a.balance_cents,a.currency),'finance-balance'));
  const info=node('div','','finance-metrics');for(const [label,key] of [['Disponible','available_cents'],['Limite','limit_cents'],['Solde du relevé','statement_balance_cents'],['Paiement minimum','minimum_payment_cents']])if(a[key]!=null)info.append(metric(label,money(a[key],a.currency)));if(a.payment_due_on)info.append(metric('Échéance',date(a.payment_due_on)));
  const query=node('input');query.type='search';query.placeholder='Rechercher une transaction';query.setAttribute('aria-label','Rechercher dans ce compte');
  const list=node('div','','finance-transaction-list'),show=button('Voir plus','finance-link'),message=node('p','','finance-status');show.hidden=true;
  panel.append(back,title,sub,balance,info,heading('Transactions'),query,message,list,show);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate?.([{opacity:0,transform:'translateX(16px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
  let source=[],limit=50;const rev=++detailRevision;
  function renderRows(){list.replaceChildren();const term=query.value.trim().toLocaleLowerCase('fr');const found=source.filter(t=>[t.description,transactionKind(t).label,t.internalPair?.other].join(' ').toLocaleLowerCase('fr').includes(term));for(const t of found.slice(0,limit)){const row=node('div','','finance-transaction'),copy=node('div','','finance-transaction-copy');const kind=transactionKind(t),mark=node('span',kind.icon,'finance-tx-mark '+kind.tone);mark.setAttribute('aria-hidden','true');copy.append(node('strong',t.description),node('small',kind.label+(t.internalPair?' probable · '+(t.internalPair.direction==='in'?'De ':'Vers ')+t.internalPair.other:'')+' · '+date(t.occurred_on)+(t.pending?' · En attente':'')));row.append(mark,copy,node('strong',transactionAmount(t),'finance-amount '+(kind.tone==='in'?'positive':'')));list.append(row);}message.textContent=found.length?'':term?'Aucun résultat.':'Aucune transaction enregistrée pour ce compte.';show.hidden=found.length<=limit;}
  query.oninput=()=>{limit=50;renderRows();};show.onclick=()=>{limit+=50;renderRows();};
  try{const snap=snapshot;const all=flowHistory||await allVisibleFinanceTransactions(snap,()=>detailRevision===rev&&snapshot===snap&&panel.isConnected);if(rev!==detailRevision||!panel.isConnected||all===null)return;source=accountHistory(all,a);renderRows();}catch{if(rev===detailRevision)message.textContent='Historique indisponible. Réessaie.';}
 }
 function drawAccounts(){accounts.replaceChildren();if(!snapshot.accounts.length){accounts.append(node('p','Aucun compte sélectionné.'));return;}
 const group=node('div','','finance-accounts');for(const a of snapshot.accounts){const card=button('','finance-account-tap'),mark=node('span','','finance-symbol'),copy=node('span','','finance-account-copy');mark.append(icon(a.account_type==='credit'?'card':'finance'));copy.append(node('strong',a.name),node('small',(accountLabels[a.account_type]||'Compte')+(a.mask?' · •••• '+a.mask:'')));card.append(mark,copy,node('strong',money(a.balance_cents,a.currency),'finance-balance'),icon('chevron'));card.onclick=()=>openAccount(a);group.append(card);}accounts.append(group);}
 async function load(force=false){
 if(loading){if(force){await loading;return load(true);}return loading;}
 visibilityDirty=false;const rev=++revision;
 const current=()=>rev===revision&&box.isConnected;
 const job=(async()=>{try{
 const next=await financeSnapshot();if(!current())return;
 if(next.partial&&snapshot){status.textContent='Données enregistrées affichées.';return;}
 let nextHistory=null;
 if(!next.partial){try{nextHistory=await allVisibleFinanceTransactions(next,current);}catch{if(snapshot){if(current())status.textContent='Données enregistrées affichées.';return;}}}
 if(!current())return;
 const changed=!snapshot||JSON.stringify([snapshot.accounts,snapshot.connections.map(c=>[c.id,c.status])])!==JSON.stringify([next.accounts,next.connections.map(c=>[c.id,c.status])]);
 const historyChanged=JSON.stringify(flowHistory)!==JSON.stringify(nextHistory);
 snapshot=next;lastLoad=Date.now();flowHistory=nextHistory;historyLoad=null;
 if(changed){drawOverview();drawAccounts();}
 if(changed||historyChanged||!flow.hasChildNodes()||force)drawFlow();
 status.textContent=next.partial?'Certaines données sont temporairement indisponibles.':'';
 }catch{if(current())status.textContent=snapshot?'Données enregistrées affichées.':'Impossible d’actualiser les finances.';}})();
 loading=job;try{await job;}finally{if(loading===job)loading=null;}
 }
const visibilityChanged=()=>{if(!root.isConnected){window.removeEventListener('finance-visibility-changed',visibilityChanged);return;}if(mode==='account')closeAccount();visibilityDirty=true;flowRevision++;revision++;flowHistory=null;historyLoad=null;snapshot=null;chartSignature=null;flow.replaceChildren();overview.replaceChildren();accounts.replaceChildren();if(mode==='main')load(true);};window.addEventListener('finance-visibility-changed',visibilityChanged);load();return {create(){settings?.();},resume(){if(mode==='account')closeAccount();if(mode==='main'){load(visibilityDirty);}}};
}
