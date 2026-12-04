# Agent 1.4
L'historique des messages est la source de mémoire automatique. Aucun doublon n'est créé; les anciens souvenirs manuels restent dans agent_memory. Le panneau de mémoire a été retiré. Les commandes locales ne sont pas enregistrées : « Ne retiens pas : texte », « Ne retiens rien », « Reprends la mémoire », « Oublie ça », « Oublie : texte », « Oublie tout ». La suspension vaut pour l'écran de chat courant; les messages temporaires disparaissent en quittant cet écran. La suppression ciblée est textuelle, pas sémantique, et les commandes ambiguës reconnues ne sont pas enregistrées. Les notes et tâches ne sont jamais supprimées par ces commandes. Le fournisseur IA n'est pas connecté; aucune extraction sémantique ni réutilisation intelligente de la mémoire n'est encore active. Les données sont protégées par RLS, sans nouveaux grants ni modification de schéma. La saisie est dans un pied de conversation au-dessus de la navigation. Tests iOS clavier et authentification à effectuer.

## 1.5 — moteur maison
Moteur déterministe en JavaScript, sans API IA, avec lecture authentifiée des tâches, notes et souvenirs; création de tâches et notes uniquement après confirmation. Les réponses normales sont sauvegardées, les réponses temporaires non. Les commandes de création utilisent les deux-points; une date explicite se place entre crochets. Budget, santé et objectifs non connectés : aucune donnée inventée. Analyse limitée aux demandes reconnues et à 10 000 éléments par lecture. Aucun changement de schéma ni accès externe. Les conseils ne sont pas un modèle de langage.

## 1.7
Analyse d'intention centralisée : sujet, demande, négation, ambiguïté. Contexte court en mémoire volatile pour les suivis de consultation des tâches. Les autres domaines distinguent discussion, conseil et action; aucune donnée non connectée n'est inventée. Les commandes de création explicites et confirmations restent nécessaires. Pas de modèle de langage ni de service externe. Les tests de classification ne remplacent pas les tests navigateur.

## 1.8
Moteur d'analyse commun : priorités essentielles, importantes, flexibles ou inconnues par domaine, budget mensuel déclaré en CAD, simulation 10 % des dépenses flexibles, tâches ouvertes et notes récentes. Les données restent dans Supabase et les calculs sont locaux. Les liens de recherche contiennent exclusivement une requête générique fixe par domaine; pas de recherche automatisée ni de transmission du contexte. Pas de liaison bancaire, santé ou courriel. Les sources sont des liens publics, pas des résultats récupérés automatiquement. Aucune action financière automatique.

## 1.9
Extraction de tâches et notes depuis des formulations naturelles françaises, dates relatives et jours de semaine, contexte de clarification en mémoire volatile. Confirmation obligatoire avant création; aucun rappel système n'est envoyé. Pas de modèle de langage : couverture limitée aux formulations reconnues. Les écritures sont soumises à confirmation et RLS.

## 2.0
Contexte de conversation étendu aux consultations et conseils de tous les domaines. Suivis de tâches par date, statut, annulation ou précision; les remerciements conservent le contexte. Contexte volatile, effacé lors des commandes de mémoire et en quittant le chat. Aucun apprentissage statistique, aucune nouvelle API. Les écritures nécessitent toujours une confirmation. Les consultations de mémoire passent avant les rappels.

## 2.1
Apprentissage déterministe de formulations personnelles à partir des corrections explicites ou reformulations après une demande de clarification. Les associations sont reconstruites depuis les 100 derniers messages chargés, sans stockage supplémentaire, et disparaissent si les messages sources sont effacés. Seules les intentions de consultation et conseil sont apprises; aucune création, modification ou suppression ne peut être déclenchée par un alias. Le mode temporaire ne participe pas à cet apprentissage. Les expressions temporelles relatives ne sont pas apprises comme alias. Pas d'entraînement de modèle.

## 2.2
Séries récurrentes : intervalle de 1 à 365 jours ou jours de semaine; occurrences matérialisées à la consultation, unicité par série/date, RLS propriétaire. Une suppression d'occurrence masque celle-ci sans recréer la tâche. Pas de notifications système. Les séries sont créées sans date de fin.

## 2.3
Vérification heuristique des intentions avant exécution. Détecte des conditions, heures et répétitions non absorbées par le parseur ainsi que certaines demandes multiples. Les actions incertaines sont bloquées et demandent une clarification. Liste fixe de thèmes publics préparée pour une future recherche; aucune requête réseau supplémentaire, aucun dictionnaire général ni détecteur universel de mots inconnus à ce stade. Les validations ne constituent pas une mesure statistique de confiance.

## 2.4
Lexique local de 50 000 formes françaises (FrequencyWords, CC BY-SA 4.0). Absences : indices, non preuve d'incompréhension. Recherche automatique de sujets publics autorisés sur Wikipédia francophone lors de conseils, définitions et incertitudes; les titres sont des constantes et aucun texte utilisateur n'est envoyé à Wikipédia. Métadonnées réseau normales (IP, origine) visibles du fournisseur. Extraits traités comme texte non fiable, jamais comme instructions; pas de réinterprétation automatique des actions. Cache RAM, délai 3,5 s, échec sans blocage. Mode temporaire sans recherche externe. Pas de recherche générale de mots inconnus arbitraires.