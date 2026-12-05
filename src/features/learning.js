import {interpret,normalize} from './intent.js?v=6.15';
// Learn only read-only intentions, never executable commands or arbitrary instructions.
const safe=new Set(['tasks','overdue','brief','notes','taskAdvice','noteAdvice','domainQuery','domainAdvice']);
const key=s=>normalize(s).replace(/[?!.,;:]+$/,'').trim();
const forbidden=s=>/\b(?:supprim\w*|effac\w*|annul\w*|ajout\w*|creer|cree|modifi\w*|enregistr\w*|coch\w*|oublie\w*|memorise\w*|mot de passe|secret|ne|jamais)\b/.test(key(s));
function validAlias(s){return s.length>=3&&s.length<=180&&!forbidden(s)&&!/\b(?:aujourd hui|demain|hier|semaine prochaine|apres demain)\b/.test(key(s));}
export function correction(text){
 const m=text.trim().match(/^(?:quand je (?:dis|t[e’']?cris|te dis|te demande)|lorsque je dis)\s+(.+?)\s*[,;]?\s+(?:je veux dire|je parle de|je veux que tu comprennes|ca veut dire|ça veut dire|je veux savoir)\s+(.+)$/i);
 if(!m)return null;
 const phrase=m[1].replace(/^[«"“\s]+|[»"”\s,]+$/g,'').trim(),meaning=m[2].trim();
 const intent=interpret(meaning,null);
 return {phrase,meaning,valid:validAlias(phrase)&&meaning.length<=250&&!forbidden(meaning)&&safe.has(intent.kind),intent};
}
const clarification=/^(?:Je ne suis pas certain de comprendre|Tu veux consulter tes tâches|Tu me parles de|Tu évoques plusieurs sujets|À quoi veux-tu répondre)/;
export function learn(history){
 const aliases=new Map();
 let prior=null,asked=false;
 for(const row of history){
  if(row.role==='assistant'){asked=clarification.test(row.content);continue;}
  if(row.role!=='user')continue;
  const c=correction(row.content);
  if(c?.valid)aliases.set(key(c.phrase),{phrase:c.phrase,meaning:c.meaning});
  const rephrase=row.content.match(/^(?:non[, ]+)?(?:je voulais dire|je veux dire|je voulais savoir|ce que je veux dire c['’]est)\s+(.+)$/i);
  if(asked&&prior&&rephrase&&validAlias(prior)&&rephrase[1].length<=250&&!forbidden(rephrase[1])&&safe.has(interpret(rephrase[1],null).kind))aliases.set(key(prior),{phrase:prior,meaning:rephrase[1]});
  prior=row.content;asked=false;
 }
 return aliases;
}
export function understand(text,context,history){
 const c=correction(text);
 if(c)return {kind:'learning',topic:null,valid:c.valid,phrase:c.phrase,meaning:c.meaning};
 const direct=interpret(text,context);
 // Explicit, recognized requests always win; learned aliases only fill gaps.
 if(!['unknown','topicClarify','taskClarify','multi'].includes(direct.kind)||!validAlias(text))return direct;
 const alias=learn(history).get(key(text));
 if(!alias)return direct;
 const next=interpret(alias.meaning,null);
 return safe.has(next.kind)?{...next,query:next.query||alias.meaning,learned:true}:direct;
}
