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
 row("Quelles sont les nouvelles de ce matin?",{kind:"external"}),
 row("Faudrait que je prenne mes vitamines à chaque jour dès demain",task("Prendre mes vitamines","2030-01-08","",1)),
 row("Le 2030-01-11 à 15h je dois aller au garage, ajoute-le",task("Aller au garage","2030-01-11","15:00")),
 row("Note sous le titre Maison : nettoyer les fenêtres",note("Maison","nettoyer les fenêtres")),
 row("Fais-moi une note qui s'appelle Voyage avec le contenu réserver hôtel",note("Voyage","réserver hôtel")),
 row("Peux-tu me montrer ce que j'ai de prévu dans mes tâches?",read("tasks")),
 row("Sors-moi mes notes enregistrées",read("notes")),
 row("Je voudrais voir mes tâches",read("tasks")),
 row("Affiche les objectifs que j'ai enregistrés",read("goals")),
 row("Je veux revoir mes notes",read("notes")),
 row("Peux-tu afficher mon budget actuel de l'application?",read("budget")),
 row("C'est quoi mon budget enregistré?",read("budget")),
 row("J'aimerais consulter les objectifs que j'ai entrés",read("goals")),
 row("J'ai envie de créer une tâche, mais je ne sais pas laquelle",{kind:"clarify"}),
 row("Ne sauvegarde pas cette idée dans mes notes",{kind:"reply"}),
 row("Quelle météo est annoncée demain?",{kind:"external"}),
 row("Quel est le prix actuel de l'action Apple?",{kind:"external"})
];
export const examDate='2030-01-07';
