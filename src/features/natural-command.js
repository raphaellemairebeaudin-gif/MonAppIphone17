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
export function naturalCommand(text,context=null,now=new Date()){
 const original=text.trim(),n=fold(original);
 if(/\b(?:ne|n')\s*.{0,60}\b(?:pas|jamais)\b|\b(?:pas besoin de|sans ajouter)\b/.test(n))return null;
 const prefix="(?:(?:s'il te plait|stp)\\s*[, ]*|(?:peux[- ]tu|pourrais[- ]tu|tu peux|je veux|je voudrais|j'aimerais|il faut)\\s+(?:que tu\\s+)?(?:me\\s+)?)*";
 const task=new RegExp('^'+prefix+'(?:ajout(?:e|er|es)|rajout(?:e|er)|cr(?:ee|eer|ees)|planifi(?:e|er)|enregistr(?:e|er)|mets|mettre)\\s+(?:(?:une|la|ma|nouvelle|un)\\s+)*(?:tache|rappel)(?:\\s+|\\s*:\\s*|$)','i').exec(n);
 const reminder=new RegExp('^'+prefix+"(?:rappelle[- ]moi|rappeler)\\s+",'i').exec(n);
 if(task||reminder){const m=task||reminder;const payload=taskPayload(original.slice(m[0].length),now);return {kind:payload.error?'taskCreateHelp':'addTask',topic:'tasks',payload};}
 const note=new RegExp('^'+prefix+'(?:ajout(?:e|er)|cr(?:ee|eer)|ecri(?:s|re)|enregistr(?:e|er))\\s+(?:(?:une|la|ma|nouvelle)\\s+)*note(?:\\s+|\\s*:\\s*|$)','i').exec(n);
 if(note){const raw=original.slice(note[0].length).replace(/^\s*:\s*/,'').trim();return {kind:raw?'addNote':'noteAction',topic:'notes',raw};}
 if(context?.kind==='taskCreateHelp'&&!/^(?:oui|non|merci|annule|stop|parfait|bonjour|salut|je ne|je veux|comment|pourquoi|quelles?|combien|montre|affiche|mes |mon |ma |ajoute|ajouter|cree|crée)\b/i.test(n)&&!/[?]$/.test(n)&&!/\b(?:budget|finances|notes|sante|objectifs|courriels)\b/.test(n)){
 const pending=context.payload?.pending||{};
 const payload=taskPayload(original,now,pending);return {kind:payload.error?'taskCreateHelp':'addTask',topic:'tasks',payload};}
 return null;
}
