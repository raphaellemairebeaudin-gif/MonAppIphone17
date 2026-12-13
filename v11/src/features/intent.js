import {taskMutation} from './task-mutation.js';
// Interpret intent separately from execution. Topic alone never triggers a data read.
import {naturalCommand} from './natural-command.js?v=6.16';
export const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[-–]/g,' ').replace(/\s+/g,' ').trim();
const topics={
 tasks:/\b(?:taches?|agenda|planning|productivite)\b/,
 notes:/\bnotes?\b/,
 finance:/\b(?:budget|finances?|depenses?|epargne|argent|revenus?|salaire|economis\w*|economies?|factures?|abonnements?)\b/,
 health:/\b(?:entrainements?|sante|nutrition|repas|sport|sommeil)\b/,
 goals:/\bobjectifs?\b/,
 mail:/\b(?:courriels?|emails?|mails?)\b/,
 interests:/\b(?:loisirs?|centres? d interet|passions?)\b/,
 daily:/\b(?:maison|vie quotidienne|menage)\b/
};
// Reuse only the immediately preceding, recognized topic; never infer a write from a generic follow-up.
export function followUp(n,context){
 if(!context?.topic)return null;
 const topic=context.topic;
 if(/^(?:non |finalement |plutot |en fait )?(?:annule|laisse tomber|oublie la demande|stop|non merci)$/.test(n))return {kind:'cancel',topic};
 if(['tasks','brief','overdue'].includes(context.kind)&&/^(?:et |pour |plutot |finalement |non )?(?:apres demain|aujourd hui|demain|cette semaine|la semaine prochaine|hier)$/.test(n))return {kind:'tasks',topic,query:n};
 if(['tasks','brief','overdue'].includes(context.kind)&&/^(?:et |seulement |juste )?(?:les )?(?:terminees|restantes|a faire|en cours|en retard)$/.test(n))return {kind:/en retard/.test(n)?'overdue':'tasks',topic,query:context.query||'aujourd hui',filter:/terminees/.test(n)?'done':'pending'};
 if(/^(?:et |alors )?(?:comment (?:je peux |puis je |faire pour )?(?:ameliorer|optimiser|economiser|faire mieux|m organiser|reduire)(?: ca| cela| plus)?|(?:donne moi |as tu )?(?:des |un )?conseils?|que me conseilles tu|comment faire mieux|qu est ce que tu me conseilles|comment je peux economiser plus)$/.test(n))return {kind:topic==='tasks'?'taskAdvice':topic==='notes'?'noteAdvice':'domainAdvice',topic};
 if(context.kind==='topicClarify'&&/^(?:consulter|voir|afficher|analyser)(?: les informations| mes donnees| ca)?$/.test(n))return {kind:topic==='tasks'?'tasks':topic==='notes'?'notes':'domainQuery',topic};
 if(context.kind==='taskClarify'&&/^(?:ajouter|creer)(?: une tache)?$/.test(n))return {kind:'taskCreateHelp',topic:'tasks'};
 if(context.kind==='taskClarify'&&/^(?:consulter|voir|afficher)(?: mes taches)?$/.test(n))return {kind:'tasks',topic:'tasks'};
 return null;
}
export function rememberContext(intent,previous,text){
 if(intent.kind==='thanks'||intent.kind==='social')return previous;
 if(['tasks','taskCreateHelp','taskClarify','taskAdvice','notes','noteAdvice','domainQuery','domainAdvice','topicClarify','brief','overdue'].includes(intent.kind)&&intent.topic)return {...intent,...(intent.kind==='tasks'?{query:intent.query||text}: {})};
 return null;
}

export function interpret(text,context=null){
 const n=normalize(text).replace(/[?!.,]+$/,'').trim();
 const domains=Object.keys(topics).filter(k=>topics[k].test(n));
 const topic=domains.length===1?domains[0]:null;
 const result=(kind,extra={})=>({kind,topic,...extra});
 if(!n)return result('unknown');
 if(/^(?:organise|prepare|planifie)(?: moi)? (?:ma|la) journee$/.test(n))return result('brief',{topic:'tasks'});
 if(/^(?:quels sont mes objectifs|mes objectifs|montre(?: moi)? mes objectifs|ou en sont mes objectifs)$/.test(n))return result('domainAdvice',{topic:'goals'});
 if(/^(?:(?:analyse |bilan de |montre moi |affiche )?mes (?:entrainements|seances|activites)(?: aujourd hui| cette semaine)?|bilan d activite|combien de seances cette semaine)$/.test(n))return result('activity',{topic:'health'});
 if(/^(?:mes transactions|analyse (?:mes|les) transactions(?: importees)?|bilan (?:de )?mes transactions|mes operations importees)$/.test(n))return result('transactions',{topic:'finance'});
 if(/^(?:mes preferences|quelles sont mes preferences|que sais tu de mes preferences)$/.test(n))return result('preferences');
 if(/^(?:quoi de neuf|que dois je surveiller|mes alertes|bilan general|bilan de ma vie)$/.test(n))return result('insights');
 if(/\b(?:ne|n)\s+.{0,50}\b(?:pas|plus|jamais)\b|\b(?:pas besoin de|sans afficher|sans montrer)\b/.test(n))return result('negative');
 if(/^(?:souviens|te souviens|tu te souviens|qu as tu retenu|memoire\s*:|rappelle moi ce que)/.test(n))return result('memory');
 // Conversational turns never authorize a write.
 if(/^(?:comment (?:ca|tu) va[s]?|ca va(?: bien)?(?: et toi)?|quoi de neuf chez toi|comment vas tu)$/.test(n))return result('social',{style:'greeting'});
 if(/^(?:qui es tu|tu es qui|c est quoi ton role|que peux tu faire|comment fonctionnes tu|es tu une ia)$/.test(n))return result('social',{style:'identity'});
 if(/^(?:je suis|je me sens|j ai eu une journee|ma journee a ete|je passe une journee)\b/.test(n)&&/\b(?:fatigue|fatiguee|stresse|stressee|triste|heureux|heureuse|content|contente|difficile|bonne|mauvaise|epuise|epuisee|fache|fachee|enerve|enervee)\b/.test(n))return result('social',{style:'feeling',positive:/\b(?:heureux|heureuse|content|contente|bonne)\b/.test(n)&&!/\b(?:pas|difficile|mauvaise|triste)\b/.test(n)});
 const mutation=taskMutation(text);if(mutation)return mutation;
 const continuation=followUp(n,context);if(continuation)return continuation;
 const natural=naturalCommand(text,context);if(natural)return natural;
 if(/^(?:souviens|te souviens|tu te souviens|qu as tu retenu|memoire\s*:|rappelle moi ce que)/.test(n))return result('memory');
 if(/^(?:merci(?: beaucoup)?|super|parfait|ok|d accord|good|genial)$/.test(n))return result('thanks');
 if(/^(?:salut|bonjour|bonsoir|hello|allo|coucou)(?: comment (?:ca|tu) va[s]?)?$/.test(n))return result('hello');
 if(/^(?:et |pour )?(?:aujourd hui|demain|cette semaine|la semaine prochaine)$/.test(n)&&context?.kind==='tasks')return result('tasks',{topic:'tasks',query:n});
 if(/^(?:oui|non|ouais|bien sur)$/.test(n))return result('ambiguousConfirmation');
 if(/^(?:fais(?: moi)? (?:un |le )?|prepare(?: moi)? (?:ma |la )?|organise(?: moi)? (?:ma |la )?)?(?:bilan(?: de)? (?:ma |la )?journee|bilan du jour|planning du jour)$/.test(n))return result('brief',{topic:'tasks'});
 if(/^(?:qu est ce que|que) (?:j ai|dois je) (?:a )?faire(?: aujourd hui| demain| cette semaine)?$/.test(n))return result('tasks',{topic:'tasks'});
 // Questions about a note may contain any other topic as the search term.
 if(/^(?:mes notes|(?:montre|affiche|liste) (?:moi )?mes notes|notes?(?: sur| contenant)\s*[: ]|recherche (?:dans )?mes notes|recherche\s*:)/.test(n))return result('notes',{topic:'notes'});
 if(domains.length>1)return result('multi',{domains});
 if(!topic)return result('unknown');
 const action=/\b(?:ajout\w*|creer?|cree\w*|planifi\w*|rajout\w*|enregistr\w*|supprim\w*|effac\w*|modifi\w*|deplac\w*|report\w*|coch\w*|decoch\w*|annul\w*|chang\w*)\b/.test(n);
 const advice=/\b(?:conseil\w*|prioris\w*|organis\w*|amelior\w*|optimis\w*|gerer|gestion|comment|aide moi|reduire|economis\w*|economies?)\b/.test(n);
 const query=/^(?:mes |mon |ma |les |le |la |quelles? (?:sont|est) |combien |quel(?:le)? |montre |affiche |liste |donne |dis |analyse |consulte |peux tu |pourrais tu |est ce que )/.test(n);
 if(topic==='tasks'){
  if(/\b(?:supprim\w*|effac\w*|modifi\w*|deplac\w*|report\w*|terminer|coch\w*|decoch\w*|annul\w*|chang\w*)\b/.test(n)&&action)return result('taskEdit');
  if(action)return result('taskCreateHelp');
  if(advice)return result('taskAdvice');
  if(query&&/\ben retard\b/.test(n))return result('overdue');
  if(/^(?:(?:mes |les |quelles sont mes |quelles sont les |quelles |montre(?: moi)? (?:mes |les )?|affiche(?: moi)? (?:mes |les )?|liste(?: moi)? (?:mes |les )?|donne(?: moi)? (?:mes |les )?|dis(?: moi)? (?:mes |les )?|combien (?:de |j ai de )?|ai je des |est ce que j ai des )?taches?(?:\s+(?:du jour|de la journee|d aujourd hui|aujourd hui|pour aujourd hui|demain|pour demain|cette semaine|de la semaine|pour cette semaine|de demain|la semaine prochaine|restantes|a faire|terminees|en cours))*|(?:peux tu|pourrais tu|est ce que tu peux) (?:me )?(?:montrer|afficher|lister|donner|dire) (?:mes |les )?taches?(?: aujourd hui| demain| cette semaine)?)$/.test(n))return result('tasks');
  return result('taskClarify');
 }
 if(topic==='notes'){
  if(action)return result('noteAction');
  if(advice)return result('noteAdvice');
  return result('topicClarify');
 }
 if(advice)return result('domainAdvice');
 if(action)return result('domainAction');
 if(query)return result('domainQuery');
 return result('topicClarify');
}
