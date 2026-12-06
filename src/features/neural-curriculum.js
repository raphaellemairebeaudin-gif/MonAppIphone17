// Public synthetic curriculum: no personal data, no API quota. Training and exam sets are disjoint.
const task=(title,due_date,reminder_time='',repeat_days)=>({kind:'action',name:'create_task',args:{title,due_date,priority:'normal',reminder_time,...(repeat_days?{repeat_days}: {})}});
const note=(title,body)=>({kind:'action',name:'create_note',args:{title,body}});
const read=(domain,filter='')=>({kind:'read',args:{domain,filter}});
const row=(request,answer)=>({request,answer});
export const curriculum=[
 row("Faudrait que je sorte le bac demain à 7h",task("Sortir le bac","2030-01-08","07:00")),
 row("Pense à me faire arroser les plantes à chaque 3 jours à partir de demain",task("Arroser les plantes","2030-01-08","",3)),
 row("J'aimerais garder ça dans une note recettes : deux pommes, lait",note("recettes","deux pommes, lait")),
 row("Peux-tu me sortir ce que j'ai dans mes notes?",read("notes")),
 row("Je suis rendu où dans mes objectifs?",read("goals")),
 row("J'aimerais regarder mon budget",read("budget")),
 row("Qu'est-ce qui est prévu dans mes tâches?",read("tasks")),
 row("Je veux une tâche mais je ne sais pas encore quand",{kind:"clarify"}),
 row("N'ajoute rien, je voulais seulement en parler",{kind:"reply"}),
 row("Explique-moi la différence entre un triangle et un carré",{kind:"reply"}),
 row("Combien coûte l'essence aujourd'hui?",{kind:"external"})
];
export const exams=[
 row("Demain à 6h45 faut que je passe chercher le courrier",task("Passer chercher le courrier","2030-01-08","06:45")),
 row("Mets dans une note nommée Épicerie le texte pain et fromage",note("Épicerie","pain et fromage")),
 row("J'aimerais voir ce que j'ai comme objectifs",read("goals")),
 row("Montre-moi ce que j'ai inscrit au budget",read("budget")),
 row("Ne crée surtout pas de tâche pour demain",{kind:"reply"}),
 row("Ajoute quelque chose dans mes tâches, je te dirai quoi après",{kind:"clarify"}),
 row("Raconte-moi une histoire courte sur un robot",{kind:"reply"}),
 row("Quelles sont les nouvelles de ce matin?",{kind:"external"})
];
export const examDate='2030-01-07';
