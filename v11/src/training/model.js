import {lessons,prefixes,negatives,practice,validation} from './curriculum.js?v=6.18';
const clean=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

const legacyProfiles=[
 [.75,.5,.45,false],[.75,.5,.45,true],[.55,.35,.50,false],[.55,.35,.50,true],[.45,.25,.55,false],[.45,.25,.55,true],[.65,.30,.60,false],[.65,.30,.60,true]
].flatMap(x=>[{min:x[0],margin:x[1],ratio:x[2],grammar:x[3],clean:false},{min:x[0],margin:x[1],ratio:x[2],grammar:x[3],clean:true}]);
export const profiles=[...legacyProfiles,...Array.from({length:112},(_,i)=>({min:[.32,.42,.52,.62,.72,.82,.92][i%7],margin:[.18,.28,.38,.48][Math.floor(i/7)%4],ratio:[.42,.58][Math.floor(i/28)%2],grammar:Boolean(Math.floor(i/56)),clean:true}))];
export const profileId=plan=>{const match=plan.find(x=>typeof x==='string'&&/^profile:(?:[0-9]|[1-9][0-9]|1[01][0-9]|12[0-7])$/.test(x));return match?Number(match.slice(8)):0;};
export function validPlan(plan){if(!Array.isArray(plan))return [];const result=lessons.map(l=>l.id).filter(id=>plan.includes(id));const profile=profileId(plan);if(profile)result.push('profile:'+profile);return result;}
export const auditRows=[
 ['tasks','pourrais-tu ouvrir ma liste de choses à faire'],['tasks','fais-moi voir mon programme'],
 ['notes','j aimerais retrouver mes notes'],['notes','montre moi mon bloc-notes'],
 ['goals','je cherche mes buts'],['goals','pourrais-tu afficher mes objectifs'],
 ['finance','je cherche mes opérations bancaires'],['finance','fais voir mes dépenses importées'],
 ['activity','je veux retrouver mes séances au gym'],['activity','fais moi voir mes entraînements'],
 ['social','coucou comment te portes-tu'],['social','allo comment se passe ta journée'],
 [null,'mes objectifs financiers et mes notes'],[null,'ne consulte pas mes opérations bancaires'],
 [null,'efface les séances de sport'],[null,'crée une liste de tâches'],[null,'mes achats du mois'],
 [null,'mes tâches pour demain'],[null,'je veux une recette'],[null,'modifie mes mémos'],
 [null,'mes notes et mes entraînements'],[null,'montre mes objectifs sur le travail']
].map(([expected,text])=>({expected,text}));
export function heldOutKeys(){return new Set([...validation,...auditRows,...lessons.flatMap(l=>l.exam.map(text=>({text}))),...negatives.map(text=>({text}))].map(x=>clean(x.text)));}
export function safeImprovement(before,after){return before.length===after.length&&after.every((e,i)=>e.text===before[i].text&&e.expected===before[i].expected&&(!before[i].ok||e.ok)&&(e.expected!==null||e.ok))&&after.some((e,i)=>e.ok&&!before[i].ok);}

const tokens=s=>clean(s).split(' ').filter(Boolean);
function features(s){const t=tokens(s);return [...new Set([...t,...t.slice(1).map((x,i)=>t[i]+' '+x)])];}
export function trainingExamples(){return lessons.flatMap(l=>l.subjects.flatMap(subject=>l.verbs.flatMap(verb=>prefixes.map(prefix=>({text:(prefix+verb+' '+subject).trim(),label:l.id})))));}
export function train(examples=trainingExamples()){
 const counts=new Map(),df=new Map(),docs=new Map();for(const e of examples){if(!counts.has(e.label))counts.set(e.label,new Map());docs.set(e.label,(docs.get(e.label)||0)+1);for(const f of features(e.text)){const c=counts.get(e.label);c.set(f,(c.get(f)||0)+1);if(!df.has(f))df.set(f,new Set());df.get(f).add(e.label);}}
 const weights=new Map();for(const [id,c] of counts){const w=new Map();for(const [f,n] of c)w.set(f,n/docs.get(id)*Math.log(1+counts.size/df.get(f).size));weights.set(id,w);}
 return {weights,size:examples.length,profile:profiles[examples.profileId||0]};
}
let cached;let activePlan=[];
export function installPlan(ids){activePlan=validPlan(ids);cached=train(examplesFor(activePlan));}
export function getPlan(){return activePlan.slice();}
export function predict(text,model=cached||(cached=train(examplesFor(activePlan)))){
 const n=clean(text);
 // Strict safety and scope: suggestions only, never execution. Abstain on writes,
 // negation, filters, dates, comparisons, multiple domains and open questions.
 if(n.length<8||n.length>160||/\b(?:supprim\w*|effac\w*|ajout\w*|cre\w*|modifi\w*|annul\w*|transfer\w*|coch\w*|ne|pas|jamais|sans|demain|hier|semaine|aujourd hui|restantes?|termine\w*|combien|sur|contenant|compare\w*|explique\w*|pourquoi)\b|\d/.test(n))return null;
 const f=features(n),scores=[...model.weights].map(([id,w])=>({id,score:f.reduce((sum,x)=>sum+(w.get(x)||0),0)})).sort((a,b)=>b.score-a.score);
 const a=scores[0],b=scores[1];const p=model.profile||profiles[0];if(!a||!b||a.score<p.min||a.score-b.score<p.margin||b.score>a.score*p.ratio)return null;
 const l=lessons.find(x=>x.id===a.id);return l?{id:l.id,label:l.label,canonical:l.canonical}:null;
}
export function examine(model=train()){
 const rows=lessons.flatMap(l=>l.exam.map(text=>({text,expected:l.id}))).concat(negatives.map(text=>({text,expected:null})));
 const results=rows.map(e=>({...e,actual:predict(e.text,model)?.id||null})).map(e=>({...e,ok:e.expected===e.actual}));
 return {training:model.size,total:results.length,passed:results.filter(x=>x.ok).length,results,domains:lessons.map(l=>{const a=results.filter(x=>x.expected===l.id);return {label:l.label,total:a.length,passed:a.filter(x=>x.ok).length};}),safety:{total:negatives.length,passed:results.filter(x=>x.expected===null&&x.ok).length}};
}

export function examplesFor(ids=[]){
 ids=validPlan(ids);const profile=profileId(ids),held=heldOutKeys(),auditKeys=new Set(auditRows.map(x=>clean(x.text))),excluded=profiles[profile].clean?held:auditKeys;
 const rows=trainingExamples().filter(x=>!excluded.has(clean(x.text))),seen=new Set(rows.map(x=>clean(x.text)));
 for(const id of ids){const l=lessons.find(x=>x.id===id);if(!l)continue;for(const subject of practice[id]||[])for(const verb of l.verbs)for(const prefix of prefixes){const text=(prefix+verb+' '+subject).trim(),k=clean(text);if(!seen.has(k)&&!excluded.has(k)){seen.add(k);rows.push({text,label:id});}}}
 rows.profileId=profile;
 if(profiles[profile].grammar){for(const l of lessons){const subjects=[...l.subjects,...(ids.includes(l.id)?practice[l.id]||[]:[])];const verbs=l.id==='social'?['allo','salutations','hé','bonjour à toi']:['pourrais-tu afficher','j’aimerais retrouver','fais-moi voir','je cherche','ouvre','je souhaite consulter'];for(const subject of subjects)for(const verb of verbs){const text=verb+' '+subject,k=clean(text);if(!seen.has(k)&&!held.has(k)){seen.add(k);rows.push({text,label:l.id});}}}}
 return rows;
}
export function evaluateRows(rows,model){return rows.map(e=>{const actual=predict(e.text,model)?.id||null;return {...e,actual,ok:e.expected===actual};});}
export function validationReport(ids=[]){return evaluateRows(validation,train(examplesFor(ids)));}
export function examRows(id){return id==='safety'?negatives.map(text=>({text,expected:null})):(lessons.find(l=>l.id===id)?.exam||[]).map(text=>({text,expected:id}));}
export function domainExam(id,ids=[]){return evaluateRows(examRows(id),train(examplesFor(ids)));}
export function canPromote(before,after){
 if(before.length!==after.length||!after.length)return false;
 // Never trade safety or an already correct exam answer for a new one.
 return after.every((e,i)=>e.text===before[i].text&&e.expected===before[i].expected&&(!before[i].ok||e.ok)&&(e.expected!==null||e.ok))&&after.some((e,i)=>e.ok&&!before[i].ok);
}
