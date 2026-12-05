
// Date and clock are live capabilities, not facts to memorize or generate.
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function temporalIntent(text){
 let n=norm(text);if(!n||n.length>180)return null;
 n=n.replace(/^(?:bonjour |salut |allo )?/,'').replace(/^(?:est ce que )?(?:tu pourrais|tu peux|pourrais tu|peux tu|tu saurais|saurais tu|voudrais tu) (?:me )?(?:dire|donner|indiquer|rappeler) /,'').replace(/^(?:je voudrais|j aimerais|je veux|je veut) (?:savoir|connaitre) /,'').replace(/^(?:dis moi|dit moi|donne moi|indique moi|rappelle moi) /,'').replace(/ (?:stp|svp|s il te plait|s il vous plait|merci)$/,'');
 if(/^(?:(?:quel|quelle) (?:jour|date) (?:est on|sommes nous|on est|nous sommes|est ce|c est)(?: aujourd hui)?|(?:quel|quelle) (?:jour|date)(?: d aujourd hui| aujourd hui)?|(?:la )?date(?: du jour| d aujourd hui| aujourd hui)?|(?:le )?jour(?: du jour| d aujourd hui)|on est quel jour|on est quelle date|nous sommes quel jour|c est quel jour(?: aujourd hui)?|c est quoi (?:la )?date(?: d aujourd hui| aujourd hui)?|quelle est la date(?: d aujourd hui| du jour| aujourd hui)?|quelle date fait on|quel jour fait on|on est le combien(?: aujourd hui)?|le combien on est|quel jour sommes nous aujourd hui)$/.test(n))return 'date';
 if(/^(?:(?:il est )?quelle heure(?: est il| est il maintenant| maintenant| il est| c est)?|(?:l )?heure(?: actuelle| maintenant)?|c est quelle heure|quelle est l heure(?: actuelle)?|il est quelle heure|c est quoi l heure)$/.test(n))return 'time';
 if(/^(?:quel (?:jour|jour de la semaine) (?:serons nous|sera t on|on sera) demain|(?:et )?quel jour demain|c est quel jour demain|quelle est la date de demain|la date de demain|demain on est quel jour)$/.test(n))return 'tomorrow';
 if(/^(?:quel jour (?:etions nous|etait on|on etait) hier|quel jour hier|la date d hier|quelle etait la date hier|hier on etait quel jour)$/.test(n))return 'yesterday';
 return null;
}
export function temporalAnswer(kind,now=new Date()){
 if(!kind||!Number.isFinite(now.getTime()))return null;
 const d=new Date(now.getTime());
 if(kind==='time')return 'Il est '+new Intl.DateTimeFormat('fr-CA',{hour:'numeric',minute:'2-digit'}).format(d)+'.';
 if(kind==='tomorrow')d.setDate(d.getDate()+1);
 if(kind==='yesterday')d.setDate(d.getDate()-1);
 const date=new Intl.DateTimeFormat('fr-CA',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d);
 return (kind==='tomorrow'?'Demain, nous serons le ':kind==='yesterday'?'Hier, nous étions le ':'Nous sommes le ')+date+'.';
}
export function everydayReply(text,now=new Date()){
 const k=temporalIntent(text);if(k)return temporalAnswer(k,now);
 const n=norm(text);
 if(/^(?:bonjour|salut|allo|coucou|bonsoir|hello|hey)(?: a toi)?$/.test(n))return 'Salut ! Comment vas-tu aujourd’hui ?';
 if(/^(?:comment (?:ca|tu) va[s]?|comment vas tu|ca va et toi|et toi comment ca va)$/.test(n))return 'Ça va bien, merci ! Et toi, comment ça va ?';
 return null;
}
