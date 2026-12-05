import {node,button} from '../core/dom.js';
import {syncTraining} from './cloud.js?v=7.4';
const format=n=>Number(n||0).toLocaleString('fr-CA');
const pct=(a,b)=>b?Math.round(a/b*100):0;
export function renderTraining(root){
 const panel=node('section','','intelligence-dashboard'),head=node('div','','intelligence-hero'),status=node('p','Connexion au centre…','intelligence-status'),metrics=node('div','','intelligence-metrics'),progress=node('div','','intelligence-card'),domains=node('div','','intelligence-card'),history=node('div','','intelligence-card'),foot=node('p','Calcul sur Supabase, pas sur ton iPhone. Les résultats sont actualisés toutes les 15 secondes lorsque cet écran est visible.','intelligence-caption');
 const avatar=node('img');avatar.src='./assets/mascot-gold-badge.webp';avatar.alt='';avatar.width=64;avatar.height=64;
 const copy=node('div');copy.append(node('h1','Mon intelligence'),status);head.append(avatar,copy);status.setAttribute('role','status');panel.append(head,metrics,progress,domains,history,foot);root.append(panel);
 let timer=null,inflight=false,disposed=false,last=null;
 function metric(label,value,sub){const card=node('div','','intelligence-metric');card.append(node('small',label),node('strong',value),node('span',sub));return card;}
 function bar(label,value,total){const item=node('div','','intelligence-line'),line=node('div','','intelligence-line-label');line.append(node('span',label),node('strong',format(value)+' / '+format(total)));const p=node('progress');p.max=Math.max(1,total);p.value=Math.min(p.max,Math.max(0,value));p.setAttribute('aria-label',label);item.append(line,p);return item;}
 function draw(row){
 const report=row.report,expanded=['v2','v3'].includes(report?.engine),stale=Date.now()-new Date(row.updated_at).getTime()>360000;status.textContent=row.phase==='complete'?'Programme évalué · en attente de nouveaux exercices':stale?'Dernier cycle ancien · état serveur à vérifier':row.cursor===0?'Prêt · premier cycle à venir':'Centre serveur actif · cycle toutes les 30 s';
 metrics.replaceChildren(metric('Examens historiques',report?pct(report.passed,report.total)+' %':'—',report?format(report.passed)+' / '+format(report.total)+' réussis':'En attente'),metric('Entraînement',report?format(report.training):'—','Exemples du modèle actif'),metric('Cycles',format(row.cycles),'Exécutés sur le serveur'),metric('Améliorations',format(row.accepted),'Validées sans régression'));
 progress.replaceChildren(node('h2','Progression'),bar('Variantes évaluées',expanded?report.explored:row.cursor,expanded?report.searchTotal:64),node('p',row.phase==='complete'?'Programme évalué. Aucun calcul répétitif inutile.':'Jusqu’à 16 variantes statistiques et 8 réseaux neuronaux par cycle, selon le budget de calcul.','intelligence-caption'));if(expanded){progress.append(bar('Contrôles hors entraînement',report.audit,report.auditTotal),bar('Abstentions de sécurité',report.safetyChecks,report.safetyTotal));const focus=(report.focus||[]).map(id=>report.domains?.find(d=>d.id===id)?.label).filter(Boolean);if(focus.length)progress.append(node('p','Priorités : '+focus.join(' · '),'intelligence-caption'));}
 if(report?.neural){const n=report.neural;progress.append(node('h2','Réseau neuronal'),bar('Candidats neuronaux',n.attempts,n.target||256),bar('Examens combinés',n.passed,n.total),node('p',n.active?'Modèle hybride actif · génération '+n.generation:'Réseau en entraînement · référence statistique active','intelligence-caption'),node('p',format(n.examples)+' exercices distincts · '+format(n.parameters)+' paramètres · '+format(n.accepted)+' promotions neuronales','intelligence-caption'));}
 if(report?.batch){const b=report.batch;progress.append(node('p','Dernier lot : '+b.statistical+' variantes statistiques · '+b.neural+' réseaux · '+b.computeMs+' ms de calcul mesuré.','intelligence-caption'));}
 if(report?.knowledge){const k=report.knowledge,docs=Array.isArray(k.documents)?k.documents:[];progress.append(node('h2','Connaissances externes'),bar('Notions documentées',docs.length,k.planned||29),node('p','Recherche autonome sur le serveur · source, révision et date conservées.','intelligence-caption'));const names={finance:'Argent',notes:'Notes',health:'Santé',training:'Entraînement',productivity:'Productivité',tasks:'Tâches',language:'Langage'};for(const [id,name] of Object.entries(names))progress.append(node('p',name+' : '+docs.filter(d=>d.domain===id).length+' notions','intelligence-caption'));if(k.last)progress.append(node('p',(k.last.ok?'Dernière acquisition : ':'Dernière tentative indisponible : ')+k.last.id,'intelligence-caption'));}
 domains.replaceChildren(node('h2','Compétences'));if(report?.domains)for(const d of report.domains)domains.append(bar(d.label,d.passed,d.total));else domains.append(node('p','Aucun examen reçu.','intelligence-caption'));
 history.replaceChildren(node('h2','Dernier cycle'),node('p','Dernière mise à jour serveur : '+new Date(row.updated_at).toLocaleString('fr-CA'),'intelligence-caption'));
 if(row.last_candidate){const c=row.last_candidate;history.append(node('strong',c.promoted?'Amélioration acceptée':'Modèle précédent conservé'),node('p','Dernier candidat : '+c.passed+' / '+c.total+' examens · '+c.validation+' validations réussies.','intelligence-caption'));}
 if(report?.failures?.length){const details=node('details');details.append(node('summary','Erreurs à travailler ('+report.failures.length+')'));for(const f of report.failures)details.append(node('p','« '+f.text+' » — '+(f.actual||'abstention')+' ; attendu : '+(f.expected||'abstention'),'intelligence-caption'));history.append(details);}
 history.append(node('p','Les scores portent sur un corpus synthétique limité, pas sur l’intelligence générale. Les examens historiques peuvent contenir des exemples déjà vus; les 22 nouveaux contrôles sont exclus de l’entraînement.','intelligence-caption'));
 }
 const visible=()=>panel.isConnected&&!document.hidden&&!panel.closest('[hidden]');
 function schedule(){clearTimeout(timer);if(!disposed&&visible())timer=setTimeout(refresh,15000);}
 async function refresh(){if(disposed||!visible()||inflight)return;inflight=true;try{const row=await syncTraining(true);if(!disposed&&visible()){if(!last||last.updated_at!==row.updated_at||row.phase!=='complete'&&Date.now()-new Date(row.updated_at).getTime()>360000||status.dataset.offline==='true'){draw(row);last=row;}status.dataset.offline='false';}}catch{if(!disposed&&visible()){status.textContent='Connexion indisponible · derniers résultats conservés';status.dataset.offline='true';}}finally{inflight=false;schedule();}}
 function visibility(){clearTimeout(timer);if(!panel.isConnected){dispose();return;}if(visible())refresh();}
 const host=panel.closest('.page-host'),app=document.querySelector('#app');
 const observer=new MutationObserver(visibility);
 observer.observe(root,{childList:true});if(host)observer.observe(host,{attributes:true,attributeFilter:['hidden']});if(app)observer.observe(app,{attributes:true,attributeFilter:['hidden']});
 // Also detect navigation that removes an ancestor.
 if(host?.parentElement)observer.observe(host.parentElement,{childList:true});
 document.addEventListener('visibilitychange',visibility);
 function dispose(){disposed=true;clearTimeout(timer);observer.disconnect();document.removeEventListener('visibilitychange',visibility);}
 refresh();
}
