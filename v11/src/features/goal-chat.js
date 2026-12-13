import {trackingOptions,trackingLabels} from './goal-tracking.js';
import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
import {normalize} from './intent.js';
import {loadGoals} from './goals.js';
export const categories=[['health','Santé et entraînement','♡'],['finance','Finances','$'],['tasks','Productivité','✓'],['interests','Centres d’intérêt','✳'],['daily','Vie quotidienne','⌂'],['notes','Connaissances et notes','▤'],['mail','Courriels','✉'],['goals','Autre objectif','◎']];
export function startMessage(id){const c=categories.find(c=>c[0]===id);return c?'J’aimerais créer un objectif dans la catégorie '+c[1]+'.':null;}
export function requestedCategory(text){return categories.find(c=>normalize(startMessage(c[0]))===normalize(text))?.[0]||null;}
const hints={health:'Quel changement veux-tu apporter à ta santé ou à ton entraînement ?',finance:'Veux-tu économiser, réduire tes dépenses ou mieux suivre ton budget ?',tasks:'Qu’aimerais-tu mieux organiser ou accomplir ?',interests:'Quel loisir ou quelle compétence veux-tu développer ?',daily:'Qu’aimerais-tu améliorer dans ton quotidien ?',notes:'Que souhaites-tu apprendre ou organiser ?',mail:'Que veux-tu améliorer dans la gestion de tes courriels ?',goals:'Quel résultat aimerais-tu atteindre ?'};
const options={finance:['Économiser davantage','Réduire mes dépenses','Préparer un achat important'],health:['Améliorer ma régularité au gym','Marcher davantage','Développer une habitude saine'],tasks:['Mieux organiser ma semaine','Terminer un projet'],interests:['Développer une compétence','Découvrir un loisir']};
export async function beginGoal(domain){
 if(!categories.some(c=>c[0]===domain))throw Error('Catégorie invalide');
 const results=await Promise.allSettled([loadGoals(),data('personal_review_items','?select=title,importance&domain=eq.'+domain+'&order=id.asc&limit=100')]);
 let reply='';
 if(results[0].status==='fulfilled'){const g=results[0].value.find(g=>g.domain===domain&&Number(g.progress)<Number(g.target));if(g)reply+='Tu as déjà un objectif en cours : « '+g.title+' ». ';}
 if(results[1].status==='fulfilled'){const rows=results[1].value;const important=rows.find(x=>['important','essential'].includes(x.importance));if(important)reply+='Tu as indiqué que « '+important.title+' » est important pour toi. ';else if(!rows.length)reply+='Tu n’as pas encore enregistré de priorités dans cette catégorie. ';}
 if(['health','finance'].includes(domain)){try{const rows=await data(domain==='health'?'personal_activity':'personal_transactions','?select=id&limit=1');reply+=domain==='health'?(rows.length?'Ton journal contient des séances. ':'Ton journal ne contient pas encore de séance. '):(rows.length?'Tu as des transactions importées. ':'Tu n’as pas encore importé de transactions. ');}catch{reply+='Les données de ce domaine sont momentanément indisponibles. ';}}
 if(results.some(r=>r.status==='rejected'))reply+='Certaines informations sont indisponibles. ';
 return {draft:{domain,stage:'title'},reply:reply+hints[domain],choices:options[domain]||[]};
}
const turn=(draft,reply,choices=[])=>({draft,reply,choices});
const numeric=s=>{const v=s.trim().replace(/\s/g,'').replace(',','.');return /^\d+(?:\.\d{1,2})?$/.test(v)&&Number(v)<=1000000000?Number(v):null;};
export function measure(s){const m=s.trim().match(/^(\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d{1,2})?)\s*(.{1,40})$/u);if(!m)return null;const target=numeric(m[1]),unit=m[2].trim();return target>0&&unit&&!/^\d/.test(unit)?{target,unit}:null;}
export function advanceGoal(draft,text,today=dateKey()){
 const s=text.trim(),n=normalize(s).replace(/[.!?]+$/,'');
 if(/^(?:annule|annuler|stop|laisse tomber|non merci)$/.test(n))return turn(null,'D’accord, objectif annulé.');
 switch(draft.stage){
 case 'title':if(s.length<3||s.length>200)return turn(draft,'Décris ton objectif en quelques mots.');return turn({...draft,title:s,stage:'measure'},'Comment mesurer ta réussite ? Par exemple 12 séances, 5000 $, ou un projet terminé.',['1 projet terminé']);
 case 'measure':{const m=measure(s);if(!m)return turn(draft,'Indique une cible positive avec son unité, par exemple 12 séances ou 5000 $.',['1 projet terminé']);const modes=trackingOptions(draft.domain,m.unit);if(modes.length>1)return turn({...draft,...m,stage:'tracking',modes},'Je peux compter automatiquement '+trackingLabels[modes[1]].toLowerCase()+' à partir d’aujourd’hui, sans filtrer un type particulier. Veux-tu cette liaison ?',['Suivi automatique','Suivi manuel']);return turn({...draft,...m,tracking_mode:'manual',tracking_start:null,stage:'progress'},'Sur cette cible de '+m.target+' '+m.unit+', où en es-tu actuellement ?',['Je pars de zéro']);}
 case 'tracking':{if(n==='suivi automatique')return turn({...draft,tracking_mode:draft.modes[1],tracking_start:today,progress:0,stage:'date'},'Le suivi commencera aujourd’hui. Quelle échéance souhaites-tu ?',['Sans échéance']);if(n==='suivi manuel')return turn({...draft,tracking_mode:'manual',tracking_start:null,stage:'progress'},'Où en es-tu actuellement ?',['Je pars de zéro']);return turn(draft,'Choisis un suivi automatique ou manuel.',['Suivi automatique','Suivi manuel']);}
 case 'progress':{const v=/^(?:je pars de zero|zero|rien|pas commence)$/.test(n)?0:numeric(s.endsWith(draft.unit)?s.slice(0,-draft.unit.length):s);if(v===null)return turn(draft,'Indique ton avancement en nombre. Je ne vais pas l’inventer.',['Je pars de zéro']);return turn({...draft,progress:v,stage:'date'},'As-tu une échéance ? Tu peux dire demain, dans 30 jours, donner une date AAAA-MM-JJ, ou choisir sans échéance.',['Sans échéance']);}
 case 'date':{let due_date=null;if(!/^(?:sans echeance|aucune|pas de date|je ne sais pas)$/.test(n)){const m=n.match(/^dans (\d{1,3}) jours?$/);if(m||n==='demain'){const d=new Date(today+'T12:00:00');d.setDate(d.getDate()+(m?Number(m[1]):1));due_date=dateKey(d);}else if(/^\d{4}-\d{2}-\d{2}$/.test(s)){const d=new Date(s+'T12:00:00Z');if(Number.isFinite(+d)&&d.toISOString().slice(0,10)===s)due_date=s;}if(!due_date||due_date<today)return turn(draft,'Choisis une date valide à venir ou sans échéance.',['Sans échéance']);}return turn({...draft,due_date,stage:'step'},'Quelle première petite action veux-tu réaliser ?',['À définir plus tard']);}
 case 'step':{if(!s||s.length>500)return turn(draft,'Précise une prochaine action de moins de 500 caractères.');const g={...draft,next_step:n==='a definir plus tard'?'':s,stage:'confirm'};return turn(g,'Voici ton objectif :\n'+g.title+'\nCible : '+g.target+' '+g.unit+'\nProgression : '+(g.tracking_mode&&g.tracking_mode!=='manual'?'calculée depuis '+g.tracking_start+' ('+trackingLabels[g.tracking_mode]+')':g.progress+' '+g.unit)+'\nÉchéance : '+(g.due_date||'aucune')+'\nProchaine action : '+(g.next_step||'à définir')+'\n\nEst-ce que je l’enregistre ?',['Enregistrer mon objectif','Annuler']);}
 case 'confirm':if(/^(?:enregistrer mon objectif|oui|confirme|enregistre)$/.test(n))return {...turn(draft,''),save:true};return turn(draft,'Souhaites-tu enregistrer ou annuler cet objectif ?',['Enregistrer mon objectif','Annuler']);
 default:return turn(null,'La préparation est interrompue.');
 }
}
export async function saveGoal(g){const {domain,title,target,unit,progress,due_date,next_step,tracking_mode='manual',tracking_start=null}=g;const rows=await data('personal_goals','','POST',{domain,title,target,unit,progress,due_date,next_step,tracking_mode,tracking_start});if(!rows?.length)throw Error('Objectif non confirmé');}
