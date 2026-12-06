// Commands are deliberately deterministic until a language model is connected.
const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[.!?]+$/,'').trim();
export function memoryCommand(text){
 const n=normalize(text);
 if(!/\b(?:ne|n)\s+.*\b(?:pas|jamais)\b/.test(n)&&/^(?:(?:j aimerais|je voudrais|je veux) que tu |(?:peux tu|pourrais tu|peux-tu|pourrais-tu) )?(?:supprim(?:e|es|er)|effac(?:e|es|er)|vid(?:e|es|er)) (?:tout(?:e)? )?(?:notre|ma|la|mon|l) (?:conversation|historique(?: de conversation)?|chat)$/.test(n))return {kind:'conversation'};
 if(/^(?:oublie tout|efface toute ma memoire|efface tout mon historique)$/.test(n))return {kind:'all'};
 if(/^(?:oublie (?:ca|cela|ce que je viens de dire)|ne (?:retiens|memorise|garde) pas (?:ca|cela|ce que je viens de dire))$/.test(n))return {kind:'last'};
 if(/^(?:reprends la memoire|retiens de nouveau|active la memoire)$/.test(n))return {kind:'resume'};
 if(/^(?:ne (?:retiens|memorise|garde) (?:plus rien|rien)|desactive la memoire)$/.test(n))return {kind:'pause'};
 const forget=text.match(/^\s*(?:oublie|efface)\s*:\s*(.+)$/is);
 if(forget)return {kind:'match',term:forget[1].trim()};
 const privatePrefix=text.match(/^\s*(?:ne\s+(?:retiens|mémorise|memorise|garde|enregistre)\s+pas|hors mémoire|hors memoire)\s*:\s*(.+)$/is);
 if(privatePrefix)return {kind:'private',content:privatePrefix[1].trim()};
 // Distinguish memory requests from completeness instructions.
 const prefix=n.replace(/^(?:(?:je (?:veux|veut|voudrais|souhaite)|j aimerais) que tu |(?:peux|pourrais) tu |s il te plait |stp )+/,'');
 const forgetRequest=/^(?:oubli(?:e|es|er)|efface de ta memoire|supprime de ta memoire)\b/.test(prefix)&&!/^oubli(?:e|es) pas\b/.test(prefix);
 const privacyRequest=/^(?:ne (?:retiens|retiennes|memorises?|gardes?|enregistres?) (?:pas|plus)|ne pas (?:retenir|memoriser|garder|enregistrer)|hors memoire)\b/.test(prefix);
 const noteInstruction=/^(?:ne (?:gardes?|enregistres?) pas|ne pas (?:garder|enregistrer))\b.*\b(?:dans|sur|a) (?:la|ma|cette|une) note\b/.test(prefix);
 const explicitMemory=/\b(?:dans (?:ta|la) memoire|de ta memoire|dans (?:ton|l) historique|hors memoire)\b/.test(n)&&/\b(?:oubli(?:e|es|er)|ne pas|ne (?:retiens|memorises?|gardes?|enregistres?)|efface|supprime)\b/.test(n);
 // Preserve the conservative privacy guard for embedded genuine requests,
 // but exclude explicit note instructions and "do not forget" wording.
 const embeddedPrivacy=/\b(?:ne pas (?:retenir|memoriser|garder|enregistrer)|ne (?:retiens|retiennes|memorises?|gardes?|enregistres?) (?:pas|plus))\b/.test(n)&&!/\b(?:ne (?:gardes?|enregistres?) pas|ne pas (?:garder|enregistrer))\b[^.!?;]*\b(?:dans|sur|a) (?:la|ma|cette|une) note\b/.test(n);
 if(forgetRequest||explicitMemory||embeddedPrivacy||privacyRequest&&!noteInstruction)return {kind:'unclear'};
 return {kind:'normal',content:text};
}
export function matchesMemory(content,term){return normalize(content).includes(normalize(term));}
