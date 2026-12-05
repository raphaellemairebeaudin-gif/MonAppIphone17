
// V8: bounded conversational retrieval and explicit, reversible teaching.
// No personal messages are transmitted to a public source or to a shared training corpus.
import {topics,normalizeKnowledge as norm,validDocument} from '../training/knowledge-catalog.js?v=8.0';
const domains={finance:['Finances',/\b(?:financ\w*|argent|budget\w*|epargne|economi\w*|banque|dettes?|depenses?)\b/],notes:['Notes',/\b(?:notes?|memorisation|carnets?|memoriser)\b/],health:['Santé',/\b(?:sante|sommeil|nutrition|alimentation)\b/],training:['Entraînement',/\b(?:entrain\w*|muscul\w*|gym|sport\w*|endurance|recuperation)\b/],productivity:['Productivité',/\b(?:productiv\w*|organisation|temps|priorit\w*|pomodoro)\b/],tasks:['Tâches et objectifs',/\b(?:tach\w*|objectif\w*|habitude\w*|planification|recurrence)\b/],language:['Langage',/\b(?:langage|langue|francais|conversation\w*|grammaire|orthograph\w*|vocabulaire|syntaxe|communic\w*)\b/]};
const examples={
 budget:'Par exemple, distinguer les revenus prévus, les dépenses fixes et les dépenses variables permet de voir ce qui reste, sans déplacer d’argent.',
 interest:'Pour illustrer les intérêts composés, 100 $ placés à 5 % par an donneraient 105 $ après un an et 110,25 $ après deux ans, sans frais ni impôts, si le taux restait fixe.',
 savings:'Une façon simple de s’organiser est de choisir un objectif, une échéance et un montant à réserver, puis de vérifier régulièrement si le plan reste réaliste.',
 debt:'On peut faire un inventaire des dettes avec les soldes, taux et échéances, sans choisir une stratégie de remboursement sans connaître la situation.',
 inflation:'Un panier qui coûtait 100 $ et qui coûte maintenant 103 $ a augmenté de 3 %. Cela illustre une variation de prix, pas nécessairement l’inflation de toute l’économie.',
 notes:'Pour une note de travail, on peut distinguer le sujet, les points importants et les actions à retenir.',
 cornell:'Tu peux organiser une page en trois parties : notes principales, mots-clés ou questions, puis un résumé.',
 mindmap:'Tu peux partir d’une idée centrale, créer des branches pour les thèmes et ajouter les détails associés.',
 summary:'Un exercice consiste à retenir l’idée centrale et quelques points indispensables, puis à reformuler sans modifier le sens.',
 health:'Pour organiser une routine, on peut noter les activités réalisées et les périodes de repos, sans en déduire un diagnostic.',
 sleep:'On peut tenir un journal des heures de coucher et de lever pour observer les habitudes, sans tirer de conclusion médicale.',
 nutrition:'Un journal des repas peut aider à décrire les habitudes, sans prescrire de régime ou de quantité.',
 training:'Pour suivre une séance, on peut noter les exercices, séries, répétitions et sensations. Le programme dépend de la personne.',
 endurance:'Un journal peut distinguer la durée, l’effort perçu et le type d’activité, sans imposer une intensité.',
 recovery:'On peut noter le repos et les sensations entre les séances pour ajuster une routine avec prudence.',
 stretching:'On peut identifier les exercices pratiqués et noter les sensations sans forcer un mouvement douloureux.',
 productivity:'Une méthode concrète consiste à choisir les trois priorités de la journée et à réserver du temps pour chacune.',
 pomodoro:'Par exemple, tu peux essayer une période de 25 minutes de concentration suivie d’une courte pause, puis adapter la durée.',
 procrastination:'Pour commencer une tâche difficile, on peut la découper en une première action très courte et clairement définie.',
 priority:'On peut séparer ce qui est urgent de ce qui est important pour décider quoi faire, planifier ou déléguer.',
 recurrence:'Pour une tâche qui revient tous les sept jours, on peut conserver une fréquence régulière plutôt que la recréer à la main.',
 goal:'On peut préciser le résultat attendu et un indicateur observable, puis diviser l’objectif en étapes.',
 planning:'Pour planifier, on peut distinguer ce qui doit être fait aujourd’hui, ce qui peut attendre et les dépendances.',
 habit:'Une habitude peut être associée à un moment régulier et suivie de façon simple.',
 language:'Par exemple, dans « je range mes notes », je est le sujet, range est le verbe et mes notes est le complément.',
 syntax:'Comparer « je lis une note » et « une note je lis » permet d’observer comment l’ordre des mots change la formulation.',
 vocabulary:'On peut apprendre un mot en associant son sens, un exemple et une reformulation, puis le réutiliser en contexte.',
 orthography:'On peut normaliser les accents pour reconnaître une demande, puis conserver les noms et le texte original pour les actions.',
 mail:'Un courriel clair peut contenir un objet précis, une demande explicite et une formule de clôture.'
};
const mutation=/\b(?:supprim\w*|effac\w*|annul\w*|ajout\w*|creer|cree|modifi\w*|transfer\w*|achete\w*|vend\w*|envoi\w*|envoie|enregistr\w*|coch\w*|ignore|execute|mot de passe|secret)\b/;
const negation=/\b(?:ne|n)\s+.{0,60}\b(?:pas|jamais|plus)\b|\b(?:sans montrer|pas besoin de|ne pas)\b/;
const personal=/\b(?:mes|mon|ma|miennes|miens|personnel(?:le)?s?)\b/;
const own=/\b(?:tu|toi|tes|ton|ta|t as|t a|as tu)\b/;
const stem=s=>norm(s).replace(/\b(?:pis|pi)\b/g,'et').replace(/\b(?:faque|fait que)\b/g,'donc').replace(/\b(?:c quoi|cest quoi|c koi|c est koi)\b/g,'c est quoi').replace(/\b(?:j aimerai|j aimerais|jaimerais)\b/g,'je voudrais').replace(/\b(?:a tu|as tu|ta tu|t as tu)\b/g,'as tu').replace(/\b(?:conaisance|conaisances|connaissence|connaissences|connaisance|connaisances)\b/g,'connaissances').replace(/\b(?:aquis|aquise|acquise|aquises)\b/g,'acquis').replace(/\b(?:tache|taches)\b/g,'taches').replace(/\b(?:finence|finences|finanse|finanses)\b/g,'finances');
const uniq=a=>[...new Set(a)];
function distance(a,b){let r=Array.from({length:b.length+1},(_,i)=>i);for(let i=0;i<a.length;i++){let q=[i+1];for(let j=0;j<b.length;j++)q.push(Math.min(q[j]+1,r[j+1]+1,r[j]+Number(a[i]!==b[j])));r=q;}return r[b.length];}
const resembles=(w,words)=>words.some(x=>w===x||w.length>=5&&Math.abs(w.length-x.length)<=1&&distance(w,x)<=1);
function selectTopics(n){
 const padded=' '+n+' ';
 const exact=topics.filter(t=>t.aliases.some(a=>padded.includes(' '+norm(a)+' ')));
 if(exact.length)return exact.map(t=>t.id);
 const words=n.split(' ').filter(x=>x.length>=5);
 const near=topics.filter(t=>t.aliases.some(a=>!norm(a).includes(' ')&&words.some(w=>resembles(w,[norm(a)]))));
 return near.length===1?[near[0].id]:[];
}
const selectDomains=n=>Object.keys(domains).filter(k=>domains[k][1].test(n));
const ctxTopics=c=>Array.isArray(c?.topicIds)?c.topicIds.filter(x=>topics.some(t=>t.id===x)):c?.topic?[c.topic]:[];
const ctxDomains=c=>Array.isArray(c?.domains)?c.domains.filter(x=>Object.hasOwn(domains,x)):[];
const make=(kind,topicIds,ds)=>({kind,topicIds:uniq(topicIds),domains:uniq(ds)});
export function understandDialogue(text,context=null){
 const n=stem(text);if(!n||n.length>700||mutation.test(n)||negation.test(n))return null;
 const ids=selectTopics(n),ds=uniq([...selectDomains(n),...ids.map(id=>topics.find(t=>t.id===id).domain)]);
 const words=n.split(' '),knows=words.some(w=>resembles(w,['connaissance','connaissances','competence','competences','apprentissage','intelligence','appris','apprendre','acquis']));
 const who=own.test(n),isPersonal=personal.test(n),prior=context?.kind==='knowledgeContext';
 const follow=prior&&/^(?:et|aussi|en|sur|pour|ok|oui|alors|donc|comment|pourquoi|explique|detaille|developpe|donne|peux|ca|c est|qu est ce|parle|compare|quelle|quel)\b/.test(n);
 const use=/\b(?:comment|appliquer|utilis\w*|pratique|exemple|concret\w*|ca sert|utile|a quoi|ca aide|mettre en pratique|faire un plan)\b/.test(n);
 const compare=/\b(?:compar\w*|difference\w*|lien|relier|rapport|ensemble|combiner|les deux)\b/.test(n);
 const explain=/^(?:c est quoi|qu est ce que|que signifie|que veut dire|definition de|explique|detaille|parle moi|comment fonctionne|comment marche|je voudrais comprendre|je voudrais savoir|peux tu m expliquer|pourrais tu m expliquer)\b/.test(n);
 // Personal application requests may use public knowledge only if explicitly about
 // applying a named concept; never replace a request for private records.
 if(isPersonal&&!(ids.length&&/\b(?:appliqu\w*|utilis\w*)\b/.test(n)&&!/\b(?:montre|affiche|consulte|analyse|liste|solde|transactions|dossier)\b/.test(n)))return null;
 if(who&&knows&&!use&&!compare)return make('inventory',[],ds);
 if(compare&&(ids.length>=2||follow&&(ctxTopics(context).length>=2||ds.length>=2))){return make('compare',ids.length>=2?ids:ctxTopics(context),ds.length?ds:ctxDomains(context));}
 if(ids.length&&(explain||use||who&&/\b(?:connai\w*|sais|connais)\b/.test(n)||follow))return make(use?'apply':'explain',ids,ds);
 if(use&&(ds.length||follow))return make('apply',ids.length?ids:follow?ctxTopics(context):[],ds.length?ds:ctxDomains(context));
 if(prior&&follow&&ds.length)return make('inventory',[],ds);
 if(prior&&follow&&ctxTopics(context).length&&(explain||/^(?:oui|ok|ca|et|alors|donc|pourquoi)\b/.test(n)))return make('explain',ctxTopics(context),ctxDomains(context));
 if(who&&knows)return make('inventory',[],ds);
 if(!isPersonal&&who&&/\b(?:comprendre|comprehension|raisonn\w*|discuter|converser|parler|repondre)\b/.test(n)&&/\b(?:comment|peux|capable|amelior\w*)\b/.test(n))return make('capability',[],ds);
 return null;
}
const eligible=d=>validDocument(d);
function available(report,now){return Array.isArray(report?.knowledge?.documents)?report.knowledge.documents.filter(d=>eligible(d)&&Date.parse(d.fetchedAt)<=now+60000&&now-Date.parse(d.fetchedAt)<45*86400000):[];}
function source(d){return d.title+' — '+d.revisionUrl+' (Wikipédia, CC BY-SA 4.0)';}
function short(d){const a=d.extract.match(/^.{35,260}?[.!?](?=\s|$)/u);return a?a[0]:d.extract.length<=260?d.extract:d.extract.slice(0,250).replace(/\s+\S*$/,'')+'…';}
const relation={
 'budget|savings':'Le budget sert à visualiser les entrées et sorties d’argent; l’épargne représente la part que l’on souhaite mettre de côté. On peut utiliser le budget pour estimer une capacité d’épargne.',
 'budget|interest':'Le budget aide à déterminer une somme disponible; les intérêts composés décrivent ensuite l’évolution mathématique possible d’une somme placée. Ce sont deux étapes distinctes.',
 'planning|priority':'La priorisation aide à choisir ce qui mérite l’attention; la planification aide à réserver un moment pour le réaliser.',
 'notes|summary':'La prise de notes conserve l’information; le résumé la condense. On peut prendre des notes pendant une discussion puis en extraire les points essentiels.',
 'language|syntax':'La grammaire décrit des règles de la langue; la syntaxe concerne notamment l’agencement des mots dans une phrase.',
 'sleep|training':'Le sommeil et le suivi de l’entraînement sont deux éléments différents d’une routine. On peut observer leurs habitudes ensemble, sans conclure à un effet médical individuel.'
};
function connection(a,b){return relation[a.id+'|'+b.id]||relation[b.id+'|'+a.id]||null;}
export function composeDialogue(intent,report,now=Date.now()){
 const ids=intent.topicIds||[],ds=intent.domains||[];
 if(intent.kind==='capability')return 'Je peux comprendre certaines formulations, tenir compte du sujet précédent, consulter ma bibliothèque et retenir des corrections explicites. Je progresse, mais je ne possède pas encore un modèle génératif général : si une demande est ambiguë, je préfère le dire plutôt que prétendre la comprendre.';
 if(!report?.knowledge)return 'Ma bibliothèque est momentanément inaccessible. Je ne veux pas inventer une réponse. Tu peux reformuler ou réessayer lorsque la connexion sera disponible.';
 const docs=available(report,now);
 if(intent.kind==='inventory'){const keys=ds.length?ds:Object.keys(domains);const lines=keys.map(k=>{const known=docs.filter(d=>d.domain===k);return domains[k][0]+' : '+(known.length?known.map(d=>d.title).join(', '):'pas encore de document disponible')+'.';});return 'Je connais actuellement '+docs.length+' notions documentées. Voici celles qui correspondent à ta demande :\n\n'+lines.join('\n')+'\n\nJe peux les expliquer, donner un exemple ou les mettre en relation lorsqu’un lien est établi.';}
 let selected=ids.length?ids.map(id=>docs.find(d=>d.id===id)).filter(Boolean):ds.flatMap(k=>docs.filter(d=>d.domain===k).slice(0,2));
 selected=selected.slice(0,3);
 if(!selected.length)return 'Je n’ai pas encore de connaissance documentaire utilisable sur ce sujet. Je ne veux pas te donner une réponse inventée. Mon centre poursuit son apprentissage.';
 const missing=ids.filter(id=>!selected.some(d=>d.id===id)).map(id=>topics.find(t=>t.id===id)?.title).filter(Boolean);
 const lines=[];
 if(intent.kind==='compare'){
  if(selected.length<2)lines.push('Je peux expliquer la notion disponible, mais je n’ai pas encore assez de sources pour les comparer.');
  else{const link=connection(selected[0],selected[1]);lines.push(link||'Je peux présenter ces notions côte à côte. Je n’ai pas encore de lien vérifié entre elles, donc je ne vais pas en inventer un.');}
 }
 for(const d of selected){lines.push(d.title+' : '+short(d));if(intent.kind==='apply'&&examples[d.id])lines.push('Exemple concret : '+examples[d.id]);}
 if(missing.length)lines.push('Je n’ai pas encore de document utilisable pour : '+missing.join(', ')+'.');
 if(selected.some(d=>['finance','health','training'].includes(d.domain)))lines.push('Il s’agit de repères généraux, pas d’un conseil financier, médical ou d’entraînement personnalisé.');
 lines.push('Sources :\n'+selected.map(source).join('\n'));
 return lines.join('\n\n');
}
export function dialogueContext(intent){return {kind:'knowledgeContext',topicIds:(intent.topicIds||[]).slice(0,3),domains:(intent.domains||[]).slice(0,7),topic:intent.topicIds?.[0]||null};}
const phraseKey=s=>stem(s);
function safePhrase(s){const n=phraseKey(s);return n.length>=4&&n.length<=180&&!mutation.test(n)&&!negation.test(n)&&!/\d|\b(?:aujourd hui|demain|hier|semaine|rendez vous|carte bancaire)\b/.test(n);}
export function teaching(text,previous=null){
 const explicit=String(text).trim().match(/^(?:quand|lorsque)\s+je\s+(?:dis|t[e’']?cris|te dis|te demande)\s+(.+?)\s*[,;:]?\s+(?:je veux dire|je parle de|ça veut dire|ca veut dire|je veux savoir|je veux que tu comprennes)\s+(.+)$/iu);
 const correction=String(text).trim().match(/^(?:non\s*[,!:]?\s*)?(?:je voulais dire|je veux dire|je voulais savoir|ce que je veux dire c['’]est|je te demandais)\s+(.+)$/iu);
 const phrase=explicit?explicit[1].replace(/^[«"“\s]+|[»"”\s,;:]+$/g,'').trim():correction&&previous?previous:null;
 const meaning=explicit?explicit[2]:correction&&previous?correction[1]:null;
 if(!phrase||!meaning)return null;
 const intent=understandDialogue(meaning,null);
 if(!safePhrase(phrase)||!safePhrase(meaning)||!intent)return null;
 return {phrase,meaning,intent};
}
export function collectTeaching(history){
 const map=new Map();let prior=null,asked=false;
 for(const row of Array.isArray(history)?history.slice(-2000):[]){
  if(row.role==='assistant'){asked=/^(?:Je ne suis pas certain|Tu veux consulter|Tu me parles de|Tu évoques plusieurs|Est-ce que tu veux dire|Je n’ai pas encore|Je n’ai pas compris|Je ne peux pas encore)/i.test(row.content||'');continue;}
  if(row.role!=='user'||typeof row.content!=='string')continue;
  const t=teaching(row.content,asked?prior:null);
  if(t)map.set(phraseKey(t.phrase),t);
  prior=row.content;asked=false;
 }
 return map;
}
export function learnedDialogue(text,history){
 if(!safePhrase(text))return null;
 const map=collectTeaching(history),n=phraseKey(text);
 const hit=map.get(n);if(hit)return hit;
 if(n.length<12)return null;
 const candidates=[...map.entries()].filter(([s])=>s.length>=12&&Math.abs(s.length-n.length)<=1&&distance(s,n)<=1);
 return candidates.length===1?candidates[0][1]:null;
}
export function restoreDialogue(history){
 const user=(Array.isArray(history)?history:[]).slice(-12);let context=null;
 for(const r of user){if(r.role!=='user')continue;const x=understandDialogue(r.content,context);if(x)context=dialogueContext(x);else if(!/^(?:merci|ok|good|parfait|d accord|super)$/i.test(stem(r.content)))context=null;}
 return context;
}
export function routeDialogue(text,context,history){
 const rows=Array.isArray(history)?history:[],lastUser=rows.slice().reverse().find(r=>r.role==='user'),lastAssistant=rows.slice().reverse().find(r=>r.role==='assistant');
 const previous=lastAssistant&&/^(?:Je ne suis pas certain|Tu veux consulter|Tu me parles de|Tu évoques plusieurs|Est-ce que tu veux dire|Je n’ai pas encore|Je n’ai pas compris|Je ne peux pas encore)/i.test(lastAssistant.content||'')?lastUser?.content:null;
 const taught=teaching(text,previous);
 if(taught)return {intent:taught.intent,taught:true,phrase:taught.phrase,meaning:taught.meaning};
 const direct=understandDialogue(text,context||restoreDialogue(rows));
 if(direct)return {intent:direct};
 const remembered=learnedDialogue(text,rows);return remembered?{intent:remembered.intent,learned:true}:null;
}
