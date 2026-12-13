const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,"'");
const names=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
export function extractRepeat(raw){
 const n=fold(raw),matches=[];
 const add=(regex,rule)=>{for(const m of n.matchAll(regex))matches.push({index:m.index,length:m[0].length,rule:rule(m)});};
 add(/\bquotidien(?:ne)?s?\b/g,()=>({repeat_days:1}));
 add(/\bhebdomadaires?\b/g,()=>({repeat_days:7}));
 add(/\b(?:tous les|tout les|chaque|a chaque) jours?(?: de la semaine)?\b/g,()=>({repeat_days:1}));
 add(/\b(?:du lundi au vendredi|(?:tous les |chaque )?jours? ouvrables)\b/g,()=>({weekdays:[1,2,3,4,5]}));
 add(/\b(?:tous les|tout les|chaque|a chaque) (\d{1,3}) jours?\b/g,m=>({repeat_days:Number(m[1])}));
 add(/\b(?:tous les|tout les|chaque|a chaque) (deux|trois|quatre|cinq|six|sept|huit|neuf|dix) jours?\b/g,m=>({repeat_days:['deux','trois','quatre','cinq','six','sept','huit','neuf','dix'].indexOf(m[1])+2}));
 add(/\b(?:toutes les|tous les|chaque) semaines?\b/g,()=>({repeat_days:7}));
 add(/\b(?:chaque|a chaque|tous les|tout les|les) ((?:dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)s?(?:(?:\s*,\s*|\s+et\s+)(?:dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)s?)*)(?: de la semaine)?\b/g,m=>({weekdays:names.map((d,i)=>m[1].includes(d)?i:-1).filter(i=>i>=0)}));
 add(/\b(?:chaque|tous les|tout les|les) week[- ]?ends?\b/g,()=>({weekdays:[0,6]}));
 if(!matches.length){if(/\b(?:recur\w*|repet\w*|chaque|tous les|tout les|toutes les|quotidien\w*|hebdomadaire\w*|mensuel\w*)\b/.test(n))return {error:'À quelle fréquence souhaites-tu répéter cette tâche ?'};return {title:raw,rule:null};}
 if(matches.length!==1)return {error:'J’ai repéré plusieurs répétitions. Laquelle veux-tu utiliser ?'};
 const m=matches[0];if(m.rule.repeat_days!==undefined&&(m.rule.repeat_days<1||m.rule.repeat_days>365))return {error:'Choisis un intervalle de 1 à 365 jours.'};
 let before=raw.slice(0,m.index),after=raw.slice(m.index+m.length);
 before=before.replace(/\s*[,;.]?\s*(?:(?:je (?:veux|veut|voudrais|souhaite)|j'aimerais)\s+qu['’]elle\s+(?:soit|sois|soie)\s+)?(?:r[ée]cu?r{1,2}[ae]nte?|r[ée]p[ée]t[ée]e?|r[ée]p[èe]te(?:-la)?)?\s*(?:à|a)?\s*$/i,'').trim();
 after=after.replace(/^[\s,;:]+/,'').trim();
 return {title:(before+' '+after).trim().replace(/^(?:r[ée]cu?r{1,2}[ae]nte?|r[ée]p[ée]t[ée]e?)\s*/i,''),rule:m.rule};
}
export function repeatLabel(rule){if(!rule)return '';if(rule.repeat_days)return rule.repeat_days===1?'Tous les jours':rule.repeat_days===7?'Chaque semaine':'Tous les '+rule.repeat_days+' jours';return 'Chaque '+rule.weekdays.map(i=>names[i]).join(', ');}
