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
 if(/\b(?:oublie|oublier|ne pas (?:retenir|memoriser|garder|enregistrer)|ne (?:retiens|memorise|garde|enregistre) pas|ne (?:retiens|memorise|garde|enregistre) plus)\b/.test(n))return {kind:'unclear'};
 return {kind:'normal',content:text};
}
export function matchesMemory(content,term){return normalize(content).includes(normalize(term));}
