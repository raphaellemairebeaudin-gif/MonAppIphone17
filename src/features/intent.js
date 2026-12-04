// Interpret intent separately from execution. Topic alone never triggers a data read.
export const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[-–]/g,' ').replace(/\s+/g,' ').trim();
const topics={
 tasks:/\b(?:taches?|agenda|planning|productivite)\b/,
 notes:/\bnotes?\b/,
 finance:/\b(?:budget|finances?|depenses?|epargne|argent|revenus?|salaire|economis\w*)\b/,
 health:/\b(?:entrainements?|sante|nutrition|repas|sport|sommeil)\b/,
 goals:/\bobjectifs?\b/,
 mail:/\b(?:courriels?|emails?|mails?)\b/,
 interests:/\b(?:loisirs?|centres? d interet|passions?)\b/,
 daily:/\b(?:maison|vie quotidienne|menage)\b/
};
export function interpret(text,context=null){
 const n=normalize(text).replace(/[?!.,]+$/,'').trim();
 const domains=Object.keys(topics).filter(k=>topics[k].test(n));
 const topic=domains.length===1?domains[0]:null;
 const result=(kind,extra={})=>({kind,topic,...extra});
 if(!n)return result('unknown');
 if(/\b(?:ne|n)\s+.{0,50}\b(?:pas|plus|jamais)\b|\b(?:pas besoin de|sans afficher|sans montrer)\b/.test(n))return result('negative');
 if(/^(?:ajoute|cree|planifie|rajoute|enregistre) (?:une |la )?tache\s*:/.test(n))return result('addTask',{topic:'tasks'});
 if(/^(?:ajoute|cree|ecris) (?:une |la )?note\s*:/.test(n))return result('addNote',{topic:'notes'});
 if(/^(?:souviens|te souviens|tu te souviens|qu as tu retenu|memoire\s*:|rappelle moi ce que)/.test(n))return result('memory');
 if(/^(?:merci(?: beaucoup)?|super|parfait|ok|d accord|good|genial)$/.test(n))return result('thanks');
 if(/^(?:salut|bonjour|bonsoir|hello|allo|coucou)(?: comment (?:ca|tu) va[s]?)?$/.test(n))return result('hello');
 if(/^(?:et |pour )?(?:aujourd hui|demain|cette semaine|la semaine prochaine)$/.test(n)&&context?.kind==='tasks')return result('tasks',{topic:'tasks',query:n});
 if(/^(?:oui|non|ouais|bien sur)$/.test(n))return result('ambiguousConfirmation');
 if(/^(?:fais(?: moi)? (?:un |le )?|prepare(?: moi)? (?:ma |la )?|organise(?: moi)? (?:ma |la )?)?(?:bilan(?: de)? (?:ma |la )?journee|bilan du jour|planning du jour)$/.test(n))return result('brief',{topic:'tasks'});
 if(/^(?:qu est ce que|que) (?:j ai|dois je) (?:a )?faire(?: aujourd hui| demain| cette semaine)?$/.test(n))return result('tasks',{topic:'tasks'});
 // Questions about a note may contain any other topic as the search term.
 if(/^(?:mes notes|(?:montre|affiche|liste) (?:moi )?mes notes|notes?(?: sur| contenant)\s*[: ]|recherche (?:dans )?mes notes|recherche\s*:)/.test(n))return result('notes',{topic:'notes'});
 if(domains.length>1)return result('multi');
 if(!topic)return result('unknown');
 const action=/\b(?:ajout\w*|creer?|cree\w*|planifi\w*|rajout\w*|enregistr\w*|supprim\w*|effac\w*|modifi\w*|deplac\w*|report\w*|coch\w*|decoch\w*|annul\w*|chang\w*)\b/.test(n);
 const advice=/\b(?:conseil\w*|prioris\w*|organis\w*|amelior\w*|optimis\w*|gerer|gestion|comment|aide moi|reduire|economiser)\b/.test(n);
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
