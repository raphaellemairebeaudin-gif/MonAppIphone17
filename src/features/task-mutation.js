const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,' ').replace(/[-–]/g,' ').replace(/\s+/g,' ').trim();
// Only explicit, single task mutations; never guess a target.
export function taskMutation(text){const raw=text.trim().replace(/[.!?]+$/,'');const n=normalize(raw);
 if(/\b(?:ne|n)\s+.*\b(?:pas|jamais)\b|\b(?:et puis|ensuite|puis|sauf|si)\b/.test(n))return null;
 const m=raw.match(/^(?:peux[- ]tu\s+|je veux que tu\s+)?(coche|décoche|decoche|termine|marque comme terminée)\s+(?:(?:la tâche|ma tâche)\s+)?(.+)$/i);
 if(!m)return null;const title=m[2].trim();if(!title||title.length>300||/^(?:tout|toutes|les tâches|mes tâches|ça|cela|la)$/i.test(title))return null;return {kind:'taskToggle',topic:'tasks',title,completed:!/^d[ée]coche$/i.test(m[1])};}
export function exactTasks(rows,title){const q=normalize(title).replace(/^«\s*|\s*»$/g,'');return rows.filter(r=>normalize(r.title)===q);}
