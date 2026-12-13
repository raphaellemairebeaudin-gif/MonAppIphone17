
import {topics,normalizeKnowledge as norm,validDocument,topicFor,generalQuestion} from '../training/knowledge-catalog.js?v=7.3';
const domains={finance:{label:'Finances',pattern:/\b(?:financ\w*|argent|budget\w*|epargne|economi\w*|banque|dettes?)\b/},notes:{label:'Notes',pattern:/\b(?:notes?|memorisation|carnets?|mem[o]s?)\b/},health:{label:'Santé',pattern:/\b(?:sante|sommeil|nutrition|alimentation)\b/},training:{label:'Entraînement',pattern:/\b(?:entrain\w*|muscul\w*|gym|sport\w*|endurance|recuperation)\b/},productivity:{label:'Productivité',pattern:/\b(?:productiv\w*|organisation|temps|priorit\w*|pomodoro)\b/},tasks:{label:'Tâches et objectifs',pattern:/\b(?:tach\w*|objectif\w*|habitude\w*|planification|recurrence)\b/},language:{label:'Langage',pattern:/\b(?:langage|langue|francais|conversation\w*|grammaire|orthograph\w*|vocabulaire|syntaxe|communic\w*)\b/}};
function editDistance(a,b){let r=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){let q=[i+1];for(let j=0;j<b.length;j++)q.push(Math.min(q[j]+1,r[j+1]+1,r[j]+Number(a[i]!==b[j])));r=q;}return r[b.length];}
function resembles(w,list){return list.some(x=>w===x||w.length>=5&&Math.abs(w.length-x.length)<=2&&editDistance(w,x)<= (w.length>=9?2:1));}
function selected(n){return Object.keys(domains).filter(k=>domains[k].pattern.test(n));}
export function understandKnowledge(text,context=null){
 const n=norm(text);if(!n||n.length>700||/\b(?:supprim\w*|effac\w*|creer|cree|ajout\w*|modifi\w*|transfer\w*|achete\w*|vend\w*|envoi\w*|envoie|annul\w*|ignore|execute|enregistre|cocher|coche|decoche)\b/.test(n))return null;
 const words=n.split(' '),ds=selected(n),subject=words.some(w=>resembles(w,['connaissance','connaissances','competence','competences','competance','competances','apprentissage','intelligence']));
 const own=/\b(?:tes|ton|ta|tu|toi|t as|t a|as tu)\b/.test(n);
 const learn=words.some(w=>resembles(w,['appris','apprend','apprendre','acquis','aquis','apprendras','apprentissage']));
 const personal=/\b(?:mes|mon|ma|miennes|miens)\b/.test(n);
 if(!personal&&own&&(subject||learn))return {kind:'inventory',domains:ds};
 const exact=topicFor(n);
 if(!personal&&exact&&generalQuestion(n))return {kind:'explain',domains:[exact.domain],topic:exact.id};
 if(!personal&&context?.kind==='knowledgeContext'&&/^(?:et |aussi |en |sur |pour )/.test(n)&&ds.length&&n.length<90)return {kind:'inventory',domains:ds};
 if(!personal&&context?.kind==='knowledgeContext'&&exact&&/^(?:explique|detaille|parle|c est quoi|qu est ce que|comment fonctionne|et )/.test(n))return {kind:'explain',domains:[exact.domain],topic:exact.id};
 if(!personal&&context?.kind==='knowledgeContext'&&/^(?:explique moi|detaille|developpe|donne moi plus de details|comment ca marche|comment ca fonctionne|c est quoi)(?: ca| cela| un peu plus)?$/.test(n)&&context.topic)return {kind:'explain',domains:context.domains||[],topic:context.topic};
 return null;
}
const cleanDocs=(report,now)=>Array.isArray(report?.knowledge?.documents)?report.knowledge.documents.filter(d=>validDocument(d)&&Date.parse(d.fetchedAt)<=now+60000&&now-Date.parse(d.fetchedAt)<45*86400000):[];
export function replyKnowledge(intent,report,now=Date.now()){
 if(!report?.knowledge)return 'Je ne peux pas consulter ma bibliothèque d’apprentissage pour le moment. Je préfère ne pas inventer ce que j’ai appris.';
 const docs=cleanDocs(report,now),wanted=intent.domains.length?intent.domains:Object.keys(domains);
 if(intent.kind==='explain'){const d=docs.find(x=>x.id===intent.topic);return d?d.title+' : '+d.extract+'\n\nSource documentaire : '+d.revisionUrl+' (Wikipédia, CC BY-SA 4.0).'+(['finance','health','training'].includes(d.domain)?'\nCe repère général ne constitue pas un conseil personnalisé.':''):'Je n’ai pas encore de document utilisable sur cette notion dans ma bibliothèque.';}
 const lines=[];for(const key of wanted){const known=docs.filter(d=>d.domain===key),total=topics.filter(t=>t.domain===key).length;if(known.length){lines.push(domains[key].label+' : '+known.map(d=>d.title).join(', ')+' ('+known.length+'/'+total+').');}else lines.push(domains[key].label+' : aucune notion documentée pour le moment.');}
 return 'Voici les connaissances que j’ai réellement acquises dans ma bibliothèque ('+docs.length+'/'+topics.length+' notions au total).\n\n'+lines.join('\n')+'\n\nJe peux t’expliquer une de ces notions à partir de sa source. Mes connaissances restent documentaires : je ne maîtrise pas encore tous les sujets.';
}
export function nextKnowledgeContext(intent){return {kind:'knowledgeContext',domains:intent.domains,topic:intent.topic||null};}
