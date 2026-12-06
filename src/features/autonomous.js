import {everydayReply} from './everyday.js?v=8.3';
import {understand} from './learning.js?v=6.16';
import {verifyUnderstanding} from './understanding-check.js?v=6.16';
import {analysisPlan} from './reasoning.js';
import {answer} from './assistant-engine.js?v=6.16';
import {needsWeb,sensitive} from './agent-contract.js?v=9.46';
import {learnedRead} from './language-learning.js?v=9.55';
import {localResult} from './local-skills.js?v=9.55';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const positive=/^(?:exactement|c est correct|c est bien ca|bonne reponse|c est exactement ca|oui c est ca)$/;
const safeRead=new Set(['tasks','overdue','brief','notes','taskAdvice','noteAdvice','domainQuery','domainAdvice','combinedReview','budgetOptions','activity','transactions','insights','preferences','memory']);
const safeSocial=new Set(['hello','social','thanks','cancel','negative','learning']);
const mutation=/\b(?:ajout\w*|creer|cree|supprim\w*|effac\w*|modifi\w*|enregistr\w*|coch\w*|decoch\w*|paie\w*|achete\w*|transfert|envoie\w*)\b/;
const stableQuestion=/^(?:qu est ce qu un|qu est ce qu une|qu est ce que|c est quoi|que signifie|definition de|quelle est la difference entre)\b/;
const unstable=/\b(?:mon|ma|mes|moi|notre|nos|ton|ta|tes|aujourd hui|demain|hier|actuel\w*|dernier\w*|prix|meteo|president|gouvernement|loi|medicament|maladie|symptome|traitement|diagnostic|sante|impot|finance|placement|investissement|danger|dosage|dose|version|quota)\b/;
const badReply=/^(?:Mode autonome|Je ne suis pas certain|Je n ai pas|Le fournisseur|Groq|Le plafond|Le moteur|La lecture|La demande|Une erreur|Je peux traiter|Lecture privee)/i;
export function recalledAnswer(text,history){
 const q=normalize(text);if(q.length<12||q.length>180||!stableQuestion.test(q)||unstable.test(q)||mutation.test(q)||needsWeb(text)||sensitive.test(text))return null;
 const h=Array.isArray(history)?history:[];
 let match=null;
 for(let i=0;i+2<h.length;i++){const [u,a,f]=h.slice(i,i+3);if(u.role!=='user'||a.role!=='assistant'||f.role!=='user'||u.has_photo||f.has_photo||normalize(u.content)!==q)continue;
 const reply=String(a.content||'');if(!positive.test(normalize(f.content))||reply.length<25||reply.length>1600||badReply.test(normalize(reply))||sensitive.test(reply)||/https?:|Sources Web|enregistr[ée]|\b(?:tu as|tes |ton |ta |toi|vous avez)\b/i.test(reply)){match=null;continue;}
 match=reply;
 }
 return match;
}
export async function autonomous(text,history,images,{fallback=false,approve=()=>false,active=()=>true,getLearningGroups=async()=>[]}={}){
 if(images?.length)return fallback?{reply:'Je ne peux pas encore lire les images avec mon moteur autonome. Les images restent dans cette conversation; réessaie quand le modèle externe est disponible.'}:null;
 if(sensitive.test(text))return fallback?{reply:'Je ne transmets pas cette information confidentielle. Reformule sans secret.'}:null;
 const action=localResult(text,images,fallback);if(action)return action;
 const everyday=everydayReply(text);if(everyday)return {reply:everyday,local:true};
 let cached=recalledAnswer(text,history);if(cached)return {reply:'D’après une réponse précédente que tu avais acceptée :\n\n'+cached,local:true};
 if(needsWeb(text))return fallback?{reply:'Je ne peux pas vérifier les informations actuelles en mode autonome. Je préfère ne pas inventer de réponse.'}:null;
 let intent=analysisPlan(text,verifyUnderstanding(text,understand(text,null,history||[])));
 const read=await learnedRead(text,images);if(read&&active())return {local:true,reply:'J’ai reconnu une formulation apprise lors de nos échanges.',reads:[read],proposals:[]};
 if(!mutation.test(normalize(text))&&(stableQuestion.test(normalize(text))||['unknown','topicClarify','taskClarify','multi'].includes(intent.kind))){try{for(const group of await getLearningGroups()){const remembered=recalledAnswer(text,group);if(remembered)return {reply:'D’après une réponse précédente que tu avais acceptée :\n\n'+remembered,local:true};const learned=understand(text,null,group);if(learned.learned&&!intent.learned)intent=analysisPlan(text,verifyUnderstanding(text,learned));}}catch{}}
 if(!fallback&&!intent.learned&&intent.kind!=='learning')return null;
 if(safeSocial.has(intent.kind)&&intent.confidence!=='uncertain')return {reply:await answer(text,{history,resolvedIntent:intent,privateMode:false}),local:true};
 if(safeRead.has(intent.kind)&&intent.confidence!=='uncertain'&&!mutation.test(normalize(text))&&active()){
 if(!await approve('Consulter tes données avec notre moteur autonome, sans les transmettre au modèle externe ?'))return {reply:'Lecture annulée.',local:true};
 if(!active())return {reply:'Lecture annulée.',local:true};
 return {reply:'Lecture privée :\n'+await answer(text,{history,resolvedIntent:intent,privateMode:false,approve:()=>false}),local:true};
 }
 return fallback?{reply:'Je ne maîtrise pas encore suffisamment cette demande pour y répondre correctement sans modèle externe. Je peux toutefois t’aider avec tes tâches, notes, objectifs et certaines analyses personnelles. Peux-tu préciser le résultat souhaité ?',local:true}:null;
}
