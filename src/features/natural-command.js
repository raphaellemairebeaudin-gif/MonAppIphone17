import {extractRepeat} from './recurrence.js';
import {dateKey} from '../core/dom.js';
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,"'");
const days=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const dates=/\b(?:apres[- ]demain|demain|aujourd'hui|(?:ce |cette )?(?:dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)(?: prochain[e]?)?)\b/g;
function dateValue(s,now){const d=new Date(now);if(s==='demain')d.setDate(d.getDate()+1);else if(/^apres[- ]demain$/.test(s))d.setDate(d.getDate()+2);else if(s!=="aujourd'hui"){const day=days.findIndex(x=>s.includes(x));if(day<0)return null;let delta=(day-d.getDay()+7)%7;if(/prochain/.test(s)&&!delta)delta=7;d.setDate(d.getDate()+delta);}return dateKey(d);}
export function taskPayload(raw,now=new Date(),previous={}){
 let text=raw.trim().replace(/^[\s:;,]+|[\s.!?]+$/g,''),due=previous.due_date||null,priority=previous.priority||'normal',reminder=previous.reminder_time||null;
 const repeat=extractRepeat(text);
 if(repeat.error)return {error:repeat.error,pending:previous};
 const rule=repeat.rule||previous.recurrence||null;
 text=repeat.title;
 const clock=[...fold(text).matchAll(/(?:^|\s)(?:a|vers)\s+([01]?\d|2[0-3])\s*(?:h(?:\s*([0-5]\d))?|:([0-5]\d))(?=\s|$)/g)];
 if(clock.length>1)return {error:'Quelle heure de rappel veux-tu choisir ?',pending:previous};
 if(clock.length){const m=clock[0];reminder=String(Number(m[1])).padStart(2,'0')+':'+(m[2]||m[3]||'00');text=(text.slice(0,m.index)+' '+text.slice(m.index+m[0].length)).trim();}
 const explicit=text.match(/\[(\d{4}-\d{2}-\d{2})\]\s*$/);
 if(explicit){due=explicit[1];text=text.slice(0,explicit.index).trim();}
 if(/\s+(?:priorit[eé] haute|haute priorit[eé]|urgent[e]?)$/i.test(text)){text=text.replace(/\s*[,;]?\s*(?:priorit[eé] haute|haute priorit[eé]|urgent[e]?)$/i,'').trim();priority='high';}
 const matches=[...fold(text).matchAll(dates)];
 if(matches.length>1||explicit&&matches.length)return {error:'Quelle date souhaites-tu choisir ?',pending:previous};
 if(matches.length){const m=matches[0];const before=text.slice(0,m.index).replace(/(?:\s+|^)(?:pour|a|à|le|ce)\s*$/i,'').trim();const after=text.slice(m.index+m[0].length).replace(/^[\s:;,]+/,'').trim();if(before&&after)return {error:'Quel jour exactement veux-tu prévoir cette tâche ?',pending:{...previous,title:text}};due=dateValue(m[0],now);text=before||after;}
 if(/\b(?:semaine prochaine|ce week[- ]end|dans \d+ jours|ce soir|ce matin|cet apres-midi)\b/.test(fold(text)))return {error:'Quel jour exactement veux-tu prévoir cette tâche ?',pending:previous};
 text=text.replace(/^(?:de\s+|d['’]\s*|[:;,]\s*)/i,'').trim();
 if(/^allez\s+au\b/i.test(text))text=text.replace(/^allez/i,'Aller');
 if(text)text=text[0].toUpperCase()+text.slice(1);
 const title=text||previous.title;
 if(!title||title.length>300)return {error:'Quelle tâche veux-tu ajouter ?',pending:{due_date:due,priority,recurrence:rule,reminder_time:reminder}};
 if(due){const d=new Date(due+'T12:00:00');if(!Number.isFinite(d.getTime())||dateKey(d)!==due)return {error:'Cette date est invalide. Quel jour veux-tu choisir ?',pending:{title,priority,recurrence:rule,reminder_time:reminder}};}
 return {title,due_date:due||dateKey(now),priority,...(reminder?{reminder_time:reminder}:{}),...(rule?{recurrence:rule}:{})};
}

const months=['janvier','fevrier','mars','avril','mai','juin','juillet','aout','septembre','octobre','novembre','decembre'];
const dayPattern=/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}(?:er)?\s+(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?:\s+\d{4})?|apres[- ]demain|demain|aujourd'hui|dans \d{1,3} jours?|ce soir|ce matin|cet apres[- ]midi|(?:ce |cette )?(?:dimanche|lundi|mardi|mercredi|jeudi|vendredi|samedi)(?: prochain[e]?)?)\b/g;
function conversationDate(raw,now){
 const d=new Date(now);d.setHours(12,0,0,0);
 if(/^\d{4}-\d{2}-\d{2}$/.test(raw)){const x=new Date(raw+'T12:00:00');return Number.isFinite(+x)&&dateKey(x)===raw?raw:null;}
 const m=raw.match(/^(\d{1,2})(?:er)?\s+([a-z]+)(?:\s+(\d{4}))?$/);
 if(m&&months.includes(m[2])){const month=months.indexOf(m[2]),day=+m[1];let y=m[3]?+m[3]:d.getFullYear(),x=new Date(y,month,day,12);if(x.getMonth()!==month||x.getDate()!==day)return null;if(!m[3]&&dateKey(x)<dateKey(d)){x=new Date(++y,month,day,12);if(x.getMonth()!==month||x.getDate()!==day)return null;}return dateKey(x);}
 if(/^dans \d+ jours?$/.test(raw)){d.setDate(d.getDate()+Number(raw.match(/\d+/)[0]));return dateKey(d);}
 if(/^(?:ce soir|ce matin|cet apres[- ]midi)$/.test(raw))return dateKey(d);
 return dateValue(raw,now);
}
export function conversationTask(raw,now=new Date(),previous={}){
 let text=raw.trim().replace(/^[\s:;,]+|[\s.!?]+$/g,''),pending={...previous,priority:previous.priority||'normal'};
 const fail=(error,field)=>({error,pending:{...pending,field}});
 const remove=m=>{text=(text.slice(0,m.index)+' '+text.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim();};
 // An explicit new date or time may correct the existing draft. Never use it as a task title.
 // Normalize only connectors, preserving the original title's accents.
 text=text.replace(/\s+et\s+(?:qu['’]elle|quel(?:le)?)\s+(?:soit|sois|soie)\s+(?:r[ée]p[ée]titi[fv][e]?|r[ée]current[e]?|r[ée]p[ée]t[ée][e]?)\s*/gi,' ');
 if(/\b(?:la veille|(?:\d+|une?)\s+(?:heures?|jours?|minutes?)\s+avant|par mois|chaque mois|une semaine sur deux)\b/.test(fold(text)))return fail('Ce rappel anticipé ou cette fréquence n’est pas encore pris en charge. Choisis un intervalle en jours et un rappel le jour même.','unsupported');
 const noNotify=/\b(?:sans|pas de)\s+(?:notification|rappel)s?\b/.test(fold(text));
 if(noNotify){pending.notify=false;delete pending.reminder_time;text=text.replace(/\b(?:sans|pas de)\s+(?:notification|rappel)s?\b/gi,' ');}
 else if(/\b(?:notification|rappel)s?\b/.test(fold(text)))pending.notify=true;
 // Extract recurrence before dates so weekday schedules are not mistaken for start dates.
 const repeat=extractRepeat(text);
 if(repeat.error){
  // Retain the original source for a retry; do not make an incomplete write.
  return fail(repeat.error,'repeat');
 }
 if(repeat.rule)pending.recurrence=repeat.rule;
 text=repeat.title;
 text=text.replace(/\b(?:avec\s+)?(?:une\s+|un\s+)?(?:notification|rappel)s?\s*(?:(?:pour\s+)?(?:la journ[ée]e m[êe]me|le jour m[êe]me|ce jour[- ]l[àa]))?/gi,' ');
 text=text.replace(/\b(?:au courant de la journ[ée]e|dans la journ[ée]e|durant la journ[ée]e|n['’]importe quand)\b/gi,' ').replace(/\b(?:au minimum|minimum|au plus t[ôo]t)\b/gi,' ').replace(/\s+/g,' ').trim();
 const clocks=[...fold(text).matchAll(/\b(?:a\s+|vers\s+|apres\s+|a partir de\s+|pas avant\s+)?([01]?\d|2[0-3])\s*(?:h(?:\s*([0-5]\d))?|:([0-5]\d))\b/g)];
 if(clocks.length>1)return fail('Quelle heure de rappel veux-tu choisir ?','time');
 if(clocks.length){const m=clocks[0];pending.reminder_time=String(+m[1]).padStart(2,'0')+':'+(m[2]||m[3]||'00');pending.notify=true;remove(m);}
 const dates=[...fold(text).matchAll(dayPattern)];
 if(dates.length>1)return fail('Quelle date souhaites-tu choisir ?','date');
 if(dates.length){const m=dates[0],due=conversationDate(m[0],now);if(!due)return fail('Cette date est invalide. Quel jour veux-tu choisir ?','date');pending.due_date=due;if(/^(?:ce soir|ce matin|cet apres[- ]midi)$/.test(m[0]))pending.period=m[0].replace(/^(?:ce|cet) /,'');remove(m);}
 const period=fold(text).match(/\b(?:le |en |du |de |au )?(matin|midi|soir|apres[- ]midi)\b/);
 if(period){pending.period=period[1];remove(period);}
 if(/\b(?:priorite haute|haute priorite|urgent[e]?)\b/.test(fold(text))){pending.priority='high';text=text.replace(/priorit[eé] haute|haute priorit[eé]|urgent[e]?/gi,' ');}
 text=text.replace(/\b(?:r[ée]p[ée]titi[fv][e]?|r[ée]current[e]?|r[ée]p[ée]t[ée][e]?)\b/gi,' ').replace(/\s+/g,' ').trim().replace(/^[\s,;:\[\]]+|[\s,;:\[\]]+$/g,'');
 while(/(?:^|\s)(?:et|pour|avec|le|la|a|à|vers|de)$/.test(fold(text)))text=text.replace(/(?:^|\s)(?:et|pour|avec|le|la|a|à|vers|de)$/i,'').trim();
 text=text.replace(/^(?:de\s+|d['’]\s*)/i,'').trim();
 if(/^allez\s+au\b/i.test(text))text=text.replace(/^allez/i,'Aller');
 if(text&&previous.title&&previous.field!=='title'&&fold(text)===fold(previous.title))text='';
 if(text&&previous.title&&previous.field!=='title')return fail('Je garde « '+previous.title+' ». Peux-tu préciser seulement la date, la fréquence ou l’heure du rappel ? ',previous.field);
 if(text)pending.title=text[0].toUpperCase()+text.slice(1);
 if(!pending.title||pending.title.length>300)return fail('Quelle tâche veux-tu ajouter ?','title');
 if(!pending.due_date)return fail('Quel jour veux-tu prévoir « '+pending.title+' » ?','date');
 if(pending.notify&&!pending.reminder_time)return fail('À quelle heure veux-tu recevoir la notification le jour même'+(pending.period?' ('+pending.period+')':'')+' ?','time');
 if(pending.period&&!pending.reminder_time&&pending.notify!==false&&!noNotify)return fail('À quelle heure veux-tu prévoir le rappel pour « '+pending.title+' » ?','time');
 const {title,due_date,priority,recurrence,reminder_time}=pending;
 return {title,due_date,priority,...(reminder_time?{reminder_time}:{}),...(recurrence?{recurrence}:{})};
}

export function naturalCommand(text,context=null,now=new Date()){
 const original=text.trim(),n=fold(original);
 if(/\b(?:ne|n')\s*.{0,60}\b(?:pas|jamais)\b|\b(?:pas besoin de|sans ajouter)\b/.test(n))return null;
 const prefix="(?:(?:s'il te plait|stp)\\s*[, ]*|(?:peux[- ]tu|pourrais[- ]tu|tu peux|je veux|je veut|je voudrais|j'aimerais|il faut)\\s+(?:que tu\\s+)?(?:me\\s+)?)*";
 const task=new RegExp('^'+prefix+'(?:ajout(?:e|er|es)|rajout(?:e|er)|cr(?:ee|eer|ees)|planifi(?:e|er)|enregistr(?:e|er)|mets|mettre)\\s+(?:(?:une|la|ma|nouvelle|un)\\s+)*(?:tache|rappel)(?:\\s+|\\s*:\\s*|$)','i').exec(n);
 const reminder=new RegExp('^'+prefix+"(?:rappelle[- ]moi|rappeler)\\s+",'i').exec(n);
 if(task||reminder){const m=task||reminder;const payload=conversationTask(original.slice(m[0].length),now,reminder?{notify:true}:{});return {kind:payload.error?'taskCreateHelp':'addTask',topic:'tasks',payload};}
 const note=new RegExp('^'+prefix+'(?:ajout(?:e|er)|cr(?:ee|eer)|ecri(?:s|re)|enregistr(?:e|er))\\s+(?:(?:une|la|ma|nouvelle)\\s+)*note(?:\\s+|\\s*:\\s*|$)','i').exec(n);
 if(note){const raw=original.slice(note[0].length).replace(/^\s*:\s*/,'').trim();return {kind:raw?'addNote':'noteAction',topic:'notes',raw};}
 if(context?.kind==='taskCreateHelp'&&!/^(?:oui|non|merci|annule|stop|parfait|bonjour|salut|je ne|je veux|comment|pourquoi|quelles?|combien|montre|affiche|mes |mon |ma |ajoute|ajouter|cree|crée)\b/i.test(n)&&!/[?]$/.test(n)&&!/\b(?:budget|finances|notes|sante|objectifs|courriels)\b/.test(n)){
 const pending=context.payload?.pending||{};
 if(pending.title&&pending.field!=='title'&&!/\b(?:\d|demain|aujourd'hui|soir|matin|midi|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|chaque|rappel|notification|jours?|semaines?|aucun)\b|\d/i.test(n))return null;
 const follow=original.replace(/^(?:finalement|plut[ôo]t|en fait|non,?)[, ]+/i,'');
 const payload=conversationTask(follow,now,pending);return {kind:payload.error?'taskCreateHelp':'addTask',topic:'tasks',payload};}
 return null;
}
