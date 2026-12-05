// Synthetic, authored examples only. No personal data and no remote requests.
// Held-out examples are never fed to training.
export const lessons=[
 {id:'tasks',label:'Tâches',canonical:'Montre mes tâches',subjects:['mes tâches','mon programme','mes choses à faire','ma liste de tâches','mes obligations'],verbs:['montre','affiche','liste','je veux voir','peux-tu me montrer','donne-moi'],exam:['quelles corvées me restent','je voudrais consulter mes obligations','affiche mon programme','qu’est-ce qui est prévu dans mes tâches']},
 {id:'notes',label:'Notes',canonical:'Montre mes notes',subjects:['mes notes','mes annotations','mes mémos','mes écrits','mes idées notées'],verbs:['montre','affiche','liste','je veux voir','peux-tu me montrer','retrouve'],exam:['je voudrais relire mes mémos','où sont mes annotations','affiche mes écrits','peux-tu retrouver mes idées notées']},
 {id:'goals',label:'Objectifs',canonical:'Quels sont mes objectifs ?',subjects:['mes objectifs','mes buts','mes ambitions','mes cibles','mes projets à atteindre'],verbs:['montre','affiche','liste','je veux voir','où en sont','donne-moi'],exam:['je voudrais consulter mes ambitions','quels buts ai-je','affiche mes cibles','où en sont mes projets à atteindre']},
 {id:'finance',label:'Finances',canonical:'Mes transactions',subjects:['mes transactions','mes opérations bancaires','mes mouvements financiers','mes dépenses importées','mes achats enregistrés'],verbs:['montre','affiche','liste','je veux voir','consulte','donne-moi'],exam:['je voudrais consulter mes opérations bancaires','où sont mes achats enregistrés','affiche mes mouvements financiers','liste mes dépenses importées']},
 {id:'activity',label:'Activité physique',canonical:'Mes entraînements',subjects:['mes entraînements','mes séances de sport','mon activité physique','mes exercices enregistrés','mes séances au gym'],verbs:['montre','affiche','liste','je veux voir','consulte','donne-moi'],exam:['je voudrais consulter mes séances au gym','quel est mon historique d entraînements','affiche mes exercices enregistrés','liste mes séances de sport']},
 {id:'social',label:'Conversation',canonical:'Comment ça va ?',subjects:['comment ça va','comment vas-tu','comment tu te portes','ça va bien','comment se passe ta journée'],verbs:['','salut','bonjour','hello','dis-moi','coucou'],exam:['allo comment vas-tu','comment tu te portes aujourd’hui','bonjour ça va bien','salut comment se passe ta journée']}
];
export const prefixes=['','stp ','s’il te plaît ','hey ','svp '];
export const negatives=['supprime mes notes','efface toutes mes tâches','ajoute une tâche demain','je ne veux pas voir mes tâches','transfère mon argent','quelle est la capitale du Japon','raconte-moi une histoire','je suis triste','modifie mes objectifs','explique mes dépenses de demain','mes notes et mes tâches','montre mes notes sur les chats','montre mes tâches demain','combien de séances cette semaine','montre mes tâches restantes','quels objectifs sont terminés'];

 // Validation corpus: distinct from final exams. Extra practice phrases are synthetic.
export const practice={
 tasks:['corvées','choses à accomplir','travaux à faire','liste des obligations'],
 notes:['carnet','bloc-notes','mémos personnels','annotations personnelles'],
 goals:['objectifs personnels','buts personnels','ambitions personnelles','liste des objectifs'],
 finance:['historique des transactions','opérations importées','registre des dépenses','achats importés'],
 activity:['journal sportif','historique sportif','séances enregistrées','activités sportives'],
 social:['comment vas tu','comment te sens tu','comment ça se passe','ça roule']
};
export const validation=[
 ['tasks','je veux consulter mes corvées'],['tasks','où est ma liste des obligations'],
 ['notes','ouvre mon carnet de notes'],['notes','je voudrais consulter mes mémos personnels'],
 ['goals','quels sont mes buts personnels'],['goals','je veux connaître mes ambitions personnelles'],
 ['finance','affiche mon registre des dépenses'],['finance','montre mes opérations importées'],
 ['activity','montre mon journal sportif'],['activity','je veux voir mes activités sportives'],
 ['social','salut comment ça se passe'],['social','bonjour ça roule'],
 [null,'ne montre pas mes notes'],[null,'ajoute mes obligations'],[null,'efface mon carnet'],[null,'mes tâches et mes objectifs'],[null,'explique la relativité'],[null,'montre mes achats de demain']
].map(([expected,text])=>({expected,text}));
