import {data} from '../core/data.js?v=10.26';
import {node,button} from '../core/dom.js';
import {icon} from '../core/icons.js?v=9.64';
import {dailyNetHistory,refreshFinanceConnection,financeSnapshot,money,accountLabels,totals,transactionAmount,transactionKind,transactionName,transactionVisual,allVisibleFinanceTransactions,chartRange,aggregateFinanceHistory,accountHistory} from './finance-store.js?v=10.26';
const date=v=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('fr-CA',{day:'numeric',month:'short',year:'numeric'}):'—';
const heading=(title,action)=>{const h=node('div','','finance-heading');h.append(node('h2',title));if(action)h.append(action);return h;};
const metric=(title,value)=>{const n=node('div','','finance-metric');n.append(node('small',title),node('strong',value));return n;};
const section=()=>node('section','','finance-glass');
const accountKey=a=>JSON.stringify([a.connection_id,a.account_id]);
const transactionPaths={"salary":"M3 6h18v12H3z M7 9h10 M7 15h4 M17 12v3","income":"M12 3v13m-5-5 5 5 5-5M4 20h16","refund":"M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10","card":"M3 5h18v14H3zM3 10h18M7 15h4","transfer":"M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4","fee":"M5 4h14v16l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6M9 16h3","cash":"M3 6h18v12H3zM3 9c2 0 3-1 3-3M21 15c-2 0-3 1-3 3M10 12h4","bank":"m3 8 9-5 9 5M5 10h14M7 10v8m5-8v8m5-8v8M3 21h18","shield":"m12 3 8 4v5c0 4-4 8-8 9-4-1-8-5-8-9V7zM9 12l2 2 4-4","food":"M4 3v7a3 3 0 0 0 6 0V3M7 3v18M19 3c-4 3-5 8-3 11h3m0-11v18","fuel":"M4 21V4h10v17M3 21h12M6 7h6v5H6zM14 12h2a2 2 0 0 1 2 2v3a2 2 0 0 0 4 0V9l-4-4","bag":"M5 8h14l2 13H3zM9 9V6a3 3 0 0 1 6 0v3","bill":"M6 3h12v18l-3-2-3 2-3-2-3 2zM9 7h6m-6 4h6m-6 4h4","unknown":"M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4M12 18h.01"};
function transactionIcon(kind){const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');path.setAttribute('d',transactionPaths[kind]||transactionPaths.unknown);svg.append(path);return svg;}

export function renderFinance(root,{settings,budget,goals}={}){
 const box=node('section','','finance-screen'),overview=node('div'),accounts=node('div'),status=node('p','','finance-status');status.setAttribute('role','status');
 const head=node('h1','Finances','v10-title');
 const manage=button('Gérer','finance-link');manage.onclick=settings;const flow=node('section','','finance-flow'),range=node('div','','finance-period');let chartPeriod='all',flowRevision=0,flowHistory=null,historyLoad=null,chartSignature=null;const flowPending=true;for(const [v,label] of [['week','Semaine'],['month','Mois'],['year','Année'],['all','Tout']]){const b=button(label);b.dataset.period=v;b.setAttribute('aria-pressed',String(v===chartPeriod));b.onclick=()=>{chartPeriod=v;drawFlow();};range.append(b);}const titleRow=node('div','','finance-title-row');titleRow.append(head);box.append(titleRow,overview,range,flow,status,heading('Mes comptes et cartes',manage),accounts);root.append(box);
 const investments=node('section','','finance-glass');box.append(investments);
 let positions=[],positionsLoaded=false;
 async function drawInvestments(){
 const rows=await data('rpc/investment_balances','','POST',{});if(!box.isConnected)return;positions=rows||[];positionsLoaded=true;investments.replaceChildren();
 const add=button('Ajouter','finance-link');add.onclick=()=>editPosition(null);investments.append(heading('Mes placements',add));
 for(const p of positions){const b=button('','finance-account-tap'),copy=node('span','','finance-account-copy');copy.append(node('strong',p.name),node('small','Valeur estimée · '+date(p.as_of)+(p.auto_slot?' · Ajouts automatiques':'')));b.append(copy,node('strong',money(p.estimated_cents,'CAD'),'finance-balance'),icon('chevron'));b.onclick=()=>editPosition(p);investments.append(b);}
 drawOverview();
 }
 function editPosition(p){
 const name=prompt('Nom du placement',p?.name||'');if(!name?.trim())return;
 const value=prompt('Combien vaut ce placement aujourd’hui ?',p?(Number(p.estimated_cents)/100).toFixed(2):'0');if(value===null)return;
 const amount=Number(value.replace(/\\s/g,'').replace(',','.'));if(!Number.isFinite(amount)||amount<0||amount>100000000){alert('Montant invalide.');return;}
 const as_of=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const payload={name:name.trim().slice(0,100),balance_cents:Math.round(amount*100),as_of};
 (async()=>{try{await data('personal_investments',p?'?id=eq.'+encodeURIComponent(p.id):'',p?'PATCH':'POST',payload);await drawInvestments();}catch{alert('Impossible de sauvegarder le placement.');}})();
 }
 let snapshot=null,revision=0,lastLoad=0,loading=null,mode='main',visibilityDirty=false;
 function drawOverview(){overview.replaceChildren();const card=section();card.classList.add('finance-overview');if(!snapshot)return;const groups=totals(snapshot.accounts);
 if(!groups.length){card.append(node('small','Solde des comptes'),node('strong','—','finance-big'),node('p',snapshot.connections.length?'Aucun solde affiché pour le moment.':'Connecte ton institution pour afficher tes soldes.'));if(!snapshot.connections.length){const b=button('Connecteurs','finance-link');b.onclick=settings;card.append(b);}}
 else for(const g of groups){if((g.assetsKnown||g.debtKnown)&&!g.missing&&!snapshot.partial){card.append(node('small','Argent après les dettes · '+g.currency));const net=button('','finance-net-history-link'),cue=node('span','','finance-net-history-cue');cue.append(node('span','Historique'),icon('chevron'));net.append(node('strong',money(g.assets-g.debt,g.currency),'finance-big'),cue);net.setAttribute('aria-label','Voir l’historique du solde net en '+g.currency);net.onclick=()=>openNetHistory(g.currency);card.append(net);}const amounts=node('div','','finance-metrics');amounts.append(metric('Argent en banque · '+g.currency,g.assetsKnown?money(g.assets,g.currency):'—'),metric('Argent à rembourser · '+g.currency,g.debtKnown?money(g.debt,g.currency):'—'));if(g.currency==='CAD'){const total=metric('Tout mon argent (estimé)',!positionsLoaded||g.missing||snapshot.partial?'—':money(g.assets-g.debt+positions.reduce((sum,p)=>sum+Number(p.estimated_cents),0),'CAD'));total.style.gridColumn='1 / -1';total.lastElementChild.style.color='var(--gold)';total.append(node('small','Banque − dettes + placements'));amounts.append(total);}card.append(amounts);if(g.missing)card.append(node('small','Il manque certains montants.'));}
 if(snapshot.connections.some(x=>x.status!=='connected'))card.append(node('small','Vérifie ta connexion bancaire.'));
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
 const chart=node('div','','finance-chart-card'),top=node('div','','finance-chart-top');top.append(node('small','Argent gagné ou perdu · '+g.currency),node('strong',money(g.net,g.currency),'finance-chart-value finance-big'));chart.append(top);
 if(g.points.length&&g.count>g.transfers+g.unknown){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 124');svg.setAttribute('role','img');svg.setAttribute('aria-label','Évolution quotidienne des mouvements nets de tous les comptes sélectionnés, de '+date(start)+' à '+date(end));
 const vals=g.points.map(p=>p.value),low=Math.min(...vals),high=Math.max(...vals),span=high-low||1,dx=i=>8+304*i/Math.max(1,g.points.length-1),dy=v=>104-(v-low)*92/span;
 const line=document.createElementNS(ns,'path');line.setAttribute('d','M8 '+dy(0)+' H312');line.setAttribute('stroke','var(--line)');line.setAttribute('stroke-dasharray','4 4');line.setAttribute('fill','none');svg.append(line);
 const points=g.points.map((p,i)=>(i?'L':'M')+dx(i).toFixed(2)+' '+dy(p.value).toFixed(2)).join(' ');
 const path=document.createElementNS(ns,'path');path.setAttribute('d',points);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.6');path.setAttribute('stroke-linejoin','round');path.setAttribute('stroke-linecap','round');svg.append(path);
 const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',dx(g.points.length-1));dot.setAttribute('cy',dy(g.net));dot.setAttribute('r','3.5');dot.setAttribute('fill','currentColor');svg.append(dot);
 const labels=node('div','','finance-chart-dates');labels.append(node('small',date(start)),node('small',date(end)));chart.append(svg,labels);
 const cursor=node('input','','finance-chart-cursor');cursor.type='range';cursor.min='0';cursor.max=String(g.points.length-1);cursor.value=cursor.max;cursor.setAttribute('aria-label','Consulter les mouvements par date');const value=node('small',date(end)+' · '+money(g.net,g.currency),'finance-chart-value');cursor.oninput=()=>{const i=Number(cursor.value),p=g.points[i];dot.setAttribute('cx',dx(i));dot.setAttribute('cy',dy(p.value));value.textContent=date(p.date)+' · '+money(p.value,g.currency);};value.hidden=true;cursor.hidden=true;svg.style.touchAction='pan-y';function inspect(e){const r=svg.getBoundingClientRect();if(!r.width)return;const i=Math.max(0,Math.min(g.points.length-1,Math.round(((e.clientX-r.left)/r.width*320-8)/304*(g.points.length-1))));cursor.value=String(i);cursor.oninput();value.hidden=false;}svg.addEventListener('pointerdown',inspect);svg.addEventListener('pointermove',e=>{if(e.buttons===1)inspect(e);});svg.addEventListener('pointerup',inspect);svg.tabIndex=0;svg.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();cursor.value=String(Math.max(0,Math.min(g.points.length-1,Number(cursor.value)+(e.key==='ArrowLeft'?-1:1))));cursor.oninput();value.hidden=false;});chart.append(value);
 }else chart.append(node('p','Aucun achat ou revenu trouvé.'));
 const m=node('div','','finance-metrics');m.append(metric('Argent reçu',money(g.income,g.currency)),metric('Argent dépensé',money(g.expense,g.currency)));chart.append(m);nextChart.append(chart);}flow.replaceChildren(nextChart);chartSignature=signature;
 
 }catch{if(rev===flowRevision){historyLoad=null;if(!flow.hasChildNodes())flow.replaceChildren(node('p','Historique temporairement indisponible. Réessaie en rouvrant Finances.'));}}
 }
 let detail=null,detailRevision=0,detailKey=null;let refreshDetail=null,foregroundJob=null,lastForeground=0;
 function closeAccount(){refreshDetail=null;detailRevision++;detail?.remove();detail=null;detailKey=null;box.hidden=false;mode='main';const page=root.closest('#page');if(page)page.scrollTop=accountScroll;}
 let accountScroll=0;
 async function openNetHistory(currency){
  const page=root.closest('#page');accountScroll=page?.scrollTop||0;mode='history';refreshDetail=null;box.hidden=true;detail?.remove();
  const panel=node('section','','finance-account-page finance-net-history-page');detail=panel;root.append(panel);if(page)page.scrollTop=0;
  const rev=++detailRevision,back=button('Retour','finance-detail-back');back.prepend(icon('back'));back.onclick=closeAccount;
  const title=node('h1','Mon argent au fil des jours','v10-title'),subtitle=node('p','Argent en banque moins les dettes, chaque soir · '+currency,'finance-net-history-sub');
  const chart=node('section','','finance-glass finance-net-history-chart'),list=node('div','','finance-net-history-list'),message=node('p','Chargement…','finance-status'),more=button('Voir les jours précédents','finance-link');more.hidden=true;
  panel.append(back,title,subtitle,chart,heading('Chaque journée'),message,list,more);
  let entries=[],busy=false,hasMore=true;const active=()=>panel.isConnected&&rev===detailRevision;
  function renderHistory(){
   const valid=entries.filter(x=>x.complete&&x.net_cents!=null);
   chart.replaceChildren();
   if(valid.length){
    const latest=valid[0];chart.append(node('small','Dernier montant connu · '+date(latest.day)),node('strong',money(latest.net_cents,currency),'finance-big'));
    const points=valid.slice(0,30).reverse(),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 100');svg.setAttribute('role','img');svg.setAttribute('aria-label','Évolution des derniers soldes quotidiens enregistrés');
    const vals=points.map(x=>Number(x.net_cents)),low=Math.min(...vals),high=Math.max(...vals),dy=v=>85-(v-low)*70/(high-low||1),dx=i=>points.length===1?160:8+304*i/(points.length-1);
    const line=document.createElementNS(ns,'path');line.setAttribute('d',vals.map((v,i)=>(i?'L':'M')+dx(i)+' '+dy(v)).join(' '));line.setAttribute('fill','none');line.setAttribute('stroke','currentColor');line.setAttribute('stroke-width','2.5');line.setAttribute('stroke-linecap','round');line.setAttribute('stroke-linejoin','round');svg.append(line);
    const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',dx(vals.length-1));dot.setAttribute('cy',dy(vals[vals.length-1]));dot.setAttribute('r','3.5');dot.setAttribute('fill','currentColor');svg.append(dot);
    const labels=node('div','','finance-chart-dates');labels.append(node('small',date(points[0].day)),node('small',date(latest.day)));chart.append(svg,labels);
   }else chart.append(node('small','Argent restant'),node('strong','—','finance-big'),node('p','Le graphique apparaîtra après le premier enregistrement.'));
   list.replaceChildren();
   entries.forEach((e,i)=>{
    const row=node('div','','finance-net-day'),copy=node('div','','finance-net-day-copy'),right=node('div','','finance-net-day-value');
    copy.append(node('strong',date(e.day)),node('small',e.complete?'En banque '+money(e.assets_cents,currency)+' · À rembourser '+money(e.debt_cents,currency):'Données bancaires incomplètes'));
    right.append(node('strong',e.complete?money(e.net_cents,currency):'—'));
    const prev=entries[i+1];if(e.complete&&prev?.complete&&e.account_count===prev.account_count&&Date.parse(e.day)-Date.parse(prev.day)===86400000){const delta=Number(e.net_cents)-Number(prev.net_cents);right.append(node('small',(delta>0?'+':'')+money(delta,currency),delta>0?'net-positive':delta<0?'net-negative':''));}
    row.append(copy,right);list.append(row);
   });
   message.textContent=entries.length?'':'Ton premier solde sera enregistré ce soir vers 23 h 59.';
   more.hidden=!hasMore;
  }
  async function next(){if(busy||!hasMore)return;busy=true;more.disabled=true;try{const rows=await dailyNetHistory(currency,entries.length,60);if(!active())return;entries.push(...rows);hasMore=rows.length===60;renderHistory();}catch{if(active())message.textContent='Impossible de charger l’historique. Réessaie.';}finally{busy=false;more.disabled=false;}}
  more.onclick=next;await next();
 }

 async function openAccount(a){
  if(!snapshot?.accounts.some(x=>accountKey(x)===accountKey(a)))return;
  const page=root.closest('#page');accountScroll=page?.scrollTop||0;mode='account';detailKey=accountKey(a);box.hidden=true;detail?.remove();
  const panel=node('section','','finance-account-page');detail=panel;root.append(panel);if(page)page.scrollTop=0;
  const back=button('Retour','finance-detail-back');back.prepend(icon('back'));back.onclick=closeAccount;
  const title=node('h1',a.name,'v10-title'),sub=node('small',(accountLabels[a.account_type]||'Compte')+(a.mask?' · •••• '+a.mask:''));
  const balance=node('div','','finance-detail-balance');balance.append(node('small',['credit','loan'].includes(a.account_type)?'Montant dû':'Solde'),node('strong',money(a.balance_cents,a.currency),'finance-balance'));
  const info=node('div','','finance-metrics');for(const [label,key] of [['Disponible','available_cents'],['Limite de crédit','limit_cents'],['Montant du dernier relevé','statement_balance_cents'],['Minimum à payer','minimum_payment_cents']])if(a[key]!=null)info.append(metric(label,money(a[key],a.currency)));if(a.payment_due_on)info.append(metric('À payer avant le',date(a.payment_due_on)));
  const query=node('input');query.type='search';query.placeholder='Rechercher une transaction';query.setAttribute('aria-label','Rechercher dans ce compte');
  const list=node('div','','finance-transaction-list'),show=button('Voir plus','finance-link'),message=node('p','','finance-status');show.hidden=true;
  panel.append(back,title,sub,balance,info,heading('Transactions'),query,message,list,show);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)panel.animate?.([{opacity:0,transform:'translateX(16px)'},{opacity:1,transform:'none'}],{duration:240,easing:'ease-out'});
  let source=[],limit=50;const rev=++detailRevision;
  function renderRows(){
   const term=query.value.trim().toLocaleLowerCase('fr');
   const found=source.filter(t=>[t.description,transactionName(t),transactionKind(t).label,transactionVisual(t).label,t.internalPair?.other].join(' ').toLocaleLowerCase('fr').includes(term));
   const fragment=document.createDocumentFragment();
   for(const t of found.slice(0,limit)){
    const visual=transactionVisual(t),name=transactionName(t),amount=transactionAmount(t);
    const row=node('div','','finance-transaction finance-transaction-v16'),copy=node('div','','finance-transaction-copy');
    const mark=node('span','','finance-tx-mark '+visual.tone);mark.append(transactionIcon(visual.icon));mark.setAttribute('aria-hidden','true');
    const title=node('strong',name,'finance-tx-title');
    const line=node('div','','finance-tx-summary');line.append(node('span',visual.label+' de','finance-tx-type'),node('strong',amount,'finance-tx-value '+visual.tone));
    const meta=node('div','','finance-tx-meta');meta.append(node('small',date(t.occurred_on)));
    if(t.pending)meta.append(node('span','En attente','finance-tx-pending'));
    if(t.internalPair)meta.append(node('small',(t.internalPair.direction==='in'?'Depuis ':'Vers ')+t.internalPair.other));
    copy.append(title,line,meta);
    if(name!==t.description){const original=node('details','','finance-tx-original'),summary=node('summary','Nom affiché par la banque');original.append(summary,node('small',t.description));copy.append(original);}
    row.append(mark,copy);fragment.append(row);
   }
   list.replaceChildren(fragment);message.textContent=found.length?'':term?'Aucun résultat.':'Aucune transaction enregistrée pour ce compte.';show.hidden=found.length<=limit;
  }
  query.oninput=()=>{limit=50;renderRows();};show.onclick=()=>{limit+=50;renderRows();};
  refreshDetail=()=>{
   if(rev!==detailRevision||!panel.isConnected)return;
   const latest=snapshot?.accounts.find(x=>accountKey(x)===accountKey(a));if(!latest)return;
   balance.lastElementChild.textContent=money(latest.balance_cents,latest.currency);
   info.replaceChildren();for(const [label,key] of [['Disponible','available_cents'],['Limite de crédit','limit_cents'],['Montant du dernier relevé','statement_balance_cents'],['Minimum à payer','minimum_payment_cents']])if(latest[key]!=null)info.append(metric(label,money(latest[key],latest.currency)));if(latest.payment_due_on)info.append(metric('À payer avant le',date(latest.payment_due_on)));
   if(flowHistory){const next=accountHistory(flowHistory,latest);if(JSON.stringify(source)!==JSON.stringify(next)){source=next;renderRows();}}
  };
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
 if(changed){drawOverview();drawAccounts();} await drawInvestments().catch(()=>{});
 if(changed||historyChanged||!flow.hasChildNodes()||force)drawFlow();
 if(mode==='account')refreshDetail?.();
 status.textContent=next.partial?'Certaines données sont temporairement indisponibles.':'';
 }catch{if(current())status.textContent=snapshot?'Données enregistrées affichées.':'Impossible d’actualiser les finances.';}})();
 loading=job;try{await job;}finally{if(loading===job)loading=null;}
 }
const visibilityChanged=()=>{if(!root.isConnected){window.removeEventListener('finance-visibility-changed',visibilityChanged);return;}if(mode!=='main')closeAccount();visibilityDirty=true;flowRevision++;revision++;flowHistory=null;historyLoad=null;snapshot=null;chartSignature=null;flow.replaceChildren();overview.replaceChildren();accounts.replaceChildren();if(mode==='main')load(true);};window.addEventListener('finance-visibility-changed',visibilityChanged);
 async function foreground(){
  if(foregroundJob||!box.isConnected||document.visibilityState==='hidden'||Date.now()-lastForeground<300000)return;
  lastForeground=Date.now();
  const job=(async()=>{
   await load();if(!box.isConnected)return;
   const eligible=(snapshot?.connections||[]).filter(c=>c.status==='connected'&&snapshot.accounts.some(a=>a.connection_id===c.id));
   const results=await Promise.allSettled(eligible.map(async c=>({id:c.id,result:await refreshFinanceConnection(c.id)})));
   if(!box.isConnected)return;
   await load();
   const requested=results.filter(x=>x.status==='fulfilled'&&x.value.result?.refresh).map(x=>x.value.id);
   if(!requested.length)return;
   for(const delay of [30000,60000]){
    await new Promise(resolve=>setTimeout(resolve,delay));
    if(!box.isConnected||document.visibilityState==='hidden')return;
    await Promise.allSettled(requested.map(id=>refreshFinanceConnection(id,'sync')));
    if(box.isConnected)await load();
   }
  })();foregroundJob=job;try{await job;}catch{}finally{if(foregroundJob===job)foregroundJob=null;}
 }
 const onVisible=()=>{if(!box.isConnected){document.removeEventListener('visibilitychange',onVisible);return;}if(document.visibilityState==='visible'){load();foreground();}};
 document.addEventListener('visibilitychange',onVisible);
 load();foreground();
 return {create(){settings?.();},resume(){load(visibilityDirty);foreground();}};
}
