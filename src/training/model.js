import {lessons,prefixes,negatives} from './curriculum.js?v=6.17';
const clean=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const tokens=s=>clean(s).split(' ').filter(Boolean);
function features(s){const t=tokens(s);return [...new Set([...t,...t.slice(1).map((x,i)=>t[i]+' '+x)])];}
export function trainingExamples(){return lessons.flatMap(l=>l.subjects.flatMap(subject=>l.verbs.flatMap(verb=>prefixes.map(prefix=>({text:(prefix+verb+' '+subject).trim(),label:l.id})))));}
export function train(examples=trainingExamples()){
 const counts=new Map(),df=new Map(),docs=new Map();for(const e of examples){if(!counts.has(e.label))counts.set(e.label,new Map());docs.set(e.label,(docs.get(e.label)||0)+1);for(const f of features(e.text)){const c=counts.get(e.label);c.set(f,(c.get(f)||0)+1);if(!df.has(f))df.set(f,new Set());df.get(f).add(e.label);}}
 const weights=new Map();for(const [id,c] of counts){const w=new Map();for(const [f,n] of c)w.set(f,n/docs.get(id)*Math.log(1+counts.size/df.get(f).size));weights.set(id,w);}
 return {weights,size:examples.length};
}
let cached;
export function predict(text,model=cached||(cached=train())){
 const n=clean(text);
 // Strict safety and scope: suggestions only, never execution. Abstain on writes,
 // negation, filters, dates, comparisons, multiple domains and open questions.
 if(n.length<8||n.length>160||/\b(?:supprim\w*|effac\w*|ajout\w*|cre\w*|modifi\w*|annul\w*|transfer\w*|coch\w*|ne|pas|jamais|sans|demain|hier|semaine|aujourd hui|restantes?|termine\w*|combien|sur|contenant|compare\w*|explique\w*|pourquoi)\b|\d/.test(n))return null;
 const f=features(n),scores=[...model.weights].map(([id,w])=>({id,score:f.reduce((sum,x)=>sum+(w.get(x)||0),0)})).sort((a,b)=>b.score-a.score);
 const a=scores[0],b=scores[1];if(!a||a.score<.75||a.score-b.score<.5||b.score>a.score*.45)return null;
 const l=lessons.find(x=>x.id===a.id);return l?{id:l.id,label:l.label,canonical:l.canonical}:null;
}
export function examine(model=train()){
 const rows=lessons.flatMap(l=>l.exam.map(text=>({text,expected:l.id}))).concat(negatives.map(text=>({text,expected:null})));
 const results=rows.map(e=>({...e,actual:predict(e.text,model)?.id||null})).map(e=>({...e,ok:e.expected===e.actual}));
 return {training:model.size,total:results.length,passed:results.filter(x=>x.ok).length,results,domains:lessons.map(l=>{const a=results.filter(x=>x.expected===l.id);return {label:l.label,total:a.length,passed:a.filter(x=>x.ok).length};}),safety:{total:negatives.length,passed:results.filter(x=>x.expected===null&&x.ok).length}};
}
