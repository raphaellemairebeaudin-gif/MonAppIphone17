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

## 2.5
Définitions explicites d'un mot via Wiktionnaire avec autorisation au cas par cas avant transmission du mot; recherches automatiques toujours limitées aux titres publics prédéfinis. Deuxième analyse en lecture seule avec équivalences linguistiques locales validées lorsque la recherche publique aboutit. Aucun contenu distant n'est converti en instruction, et aucune écriture ne résulte de la réanalyse. Le lexique ne garantit pas une compréhension générale. Pas de requête externe en mode temporaire. Le fournisseur reçoit les métadonnées réseau et le mot explicitement autorisé. Les demandes de définition multi-mots ou arbitraires ne sont pas envoyées automatiquement.

## 2.6 — raisonnement, phase 1
Planification de consultations multidomaines lorsqu'une demande explicite d'analyse/conseil est reconnue, sans mutation. Comparaison budgétaire de trois scénarios (5/10/20 % des dépenses flexibles déclarées), prise en compte du déficit, protection des dépenses essentielles/importantes, hypothèses et données manquantes explicites. Synthèse croisée à partir des priorités saisies; relations entre domaines non inventées. Pas de modèle de langage, de nouvel accès externe ni de migration. Les occurrences récurrentes sont matérialisées comme lors de la lecture habituelle des tâches. Les requêtes et scénarios ne constituent pas des transactions ni des conseils financiers professionnels.

## 2.7 — mémoire, objectifs et initiatives locales
Lecture des 2 000 derniers messages pour les associations et préférences explicites, sans duplication persistante. Les préférences pertinentes sont rappelées dans les conseils, pas présumées ni utilisées pour déclencher des écritures. Les objectifs mesurables sont stockés dans personal_goals, avec RLS propriétaire, progression manuelle, unité, date et prochaine action. Le panneau Ma vie analyse à l'ouverture les tâches prioritaires, retards, objectifs dépassés et déficit budgétaire déclaré; actualisation manuelle, pas de notifications en arrière-plan. Les données externes (banque, courriels, Apple Santé) ne sont pas connectées. Les calculs restent locaux. Les lectures sont bornées, les résultats incomplets signalés pour les alertes.

## 2.8 — import financier CSV
Import de transactions CAD via fichier local (maximum 2 Mo, 5 000 lignes). Séparateur, décimales, en-tête et colonnes sélectionnés explicitement; format date ISO, montant signé, aperçu obligatoire. Seules les trois colonnes choisies et métadonnées d'import sont envoyées à Supabase après confirmation. Pas de connexion bancaire, pas de détection des transferts ni de rapprochement automatique, pas d'écrasement du budget prévisionnel. Un import est une insertion groupée; les doublons inter-imports restent à éviter. RLS propriétaire, suppression totale des imports confirmée. Format Desjardins réel à vérifier avec un export anonymisé. Analyse par libellé sur 10 000 opérations maximum.

## 2.9 — activités
Journal manuel d'entraînements et import sélectif export.xml Apple Santé, 20 Mo et 5 000 séances maximum. Extraction locale des balises Workout sans DOM ni résolution d'entités; seules les séances reconnues, leur date, durée, type et clé de déduplication (type et horodatages) sont enregistrées après confirmation. Le fichier complet n'est pas transmis. Les doublons exacts Apple sont ignorés, pas les doublons entre saisie manuelle et Apple. RLS propriétaire, aucune liaison Apple en direct, pas d'évaluation médicale. Rapport semaine/jour, synthèse dans les conseils santé. Les objectifs ne sont pas mis à jour automatiquement.

## 3.0
Navigation flottante monochrome et onglet Objectifs. Catégorie sélectionnée : message automatiquement envoyé au chat, vérification des données existantes, entretien guidé, confirmation explicite avant sauvegarde. Brouillon volatil, pas de changement de schéma. Objectifs existants modifiables. Tests physiques iPhone à faire.


## 3.2 — session persistante
Option Rester connecté cochée par défaut. Seuls le jeton de renouvellement rotatif et l'identifiant de compte sont conservés dans localStorage, aucun mot de passe ni jeton d'accès persistant. Renouvellement avant expiration, au premier plan et avant REST; verrou Web Locks si disponible, requête unique par onglet. Erreur réseau temporaire : jeton conservé. Déconnexion locale et révocation distante scope local. Stockage accessible au JavaScript de même origine (risque XSS/appareil partagé); CSP conservée. Pas de Face ID ni cookie HttpOnly; pas de migration. Tests iPhone réels à faire.

## 3.3 — objectifs connectés
Suivi automatique volontaire des séances, minutes, jours actifs ou tâches cochées (par date d'échéance de la tâche), depuis une date choisie jusqu'à aujourd'hui ou l'échéance de l'objectif. Calcul à la consultation, sans écraser la progression manuelle; les anciens objectifs restent manuels. Toutes les séances/tâches de la période sont comptées, sans filtre de type. Les doublons manuels/Apple peuvent influer sur les résultats. Les données incomplètes ou indisponibles ne sont pas assimilées à zéro. Pas de rapprochement bancaire automatique. RLS existante conservée.


## 3.4 — Web Push
Abonnement par appareil, opt-in iOS, clés VAPID côté Supabase, notifications génériques, horaire quotidien et heures silencieuses, rappels tâches et objectifs manuels. Test limité à un par jour. Désabonnement à la déconnexion. Fonction Edge personal-push et cron horaire minute 5. Pas de rappel individuel à la minute ni d'alertes automatiques pour objectifs connectés ou recommandations. Livraison réelle à vérifier sur iPhone. Limite serveur actuelle 100 appareils par passage.

## 3.5 — rappels individuels
Heure facultative à la création, héritée par les occurrences récurrentes. Modification de l’heure sur une occurrence existante uniquement. Vérification serveur toutes les cinq minutes dans le fuseau de l’appareil, fenêtre de cinq minutes, suppression des doublons par appareil/tâche/date, regroupement des tâches simultanées. Heures silencieuses : rappels individuels ignorés, non reportés. Notification générique, ouverture de Tâches au toucher. Pas de garantie de livraison ni de minute exacte; test physique requis. Les rappels quotidiens restent indépendants.


## 3.6 — alertes intelligentes
Déclenchement des rappels à la minute prévue via vérification SQL filtrée. Alertes objectifs manuels et connectés : échéance dans trois jours, dépassée, ou cible atteinte, une seule fois par objectif et état, regroupées par appareil au rappel quotidien. Recommandations facultatives : tâche prioritaire en retard ou déficit sur budget déclaré, maximum une par sept jours; désactivées par défaut. Notifications sans détails personnels; ouverture de la page concernée. Pas de promesse de livraison exacte, ni d'analyse IA externe. Tests iPhone à faire.


## 3.7 — fondations Plaid
Écran Finances → Connexion bancaire. Tables bank_connections et bank_transactions protégées par RLS et accessibles en lecture au propriétaire seulement; table privée bank_private.tokens destinée aux références Vault. Aucun identifiant bancaire ni clé Plaid dans le client. Aucune connexion réelle activée; compte développeur Trial, configuration serveur, test Sandbox, validation des permissions et du coût requis. Les transactions bancaires restent distinctes des imports CSV. Préférence pour Hosted Link sur origine Plaid afin de ne pas charger son SDK dans l’origine de la PWA; vérifier disponibilité et tarification avant activation.


## 3.8 — paramètres et connecteurs
Paramètres plein écran, fermeture vers la page précédente, menus groupés et recherche des connecteurs. Catalogue informatif : Desjardins en pause, Apple Santé import manuel, Gmail/Agenda/Drive à venir. Aucun nouveau service activé. Notifications déplacées sans changement serveur. Connexion bancaire retirée de Finances, tables et module Plaid conservés sans activation. Imports CSV et Apple Santé restent dans Ma vie.


## 3.9 — notifications épurées
Menu Appareils retiré, Notifications à sa place, sans doublon. Trois interrupteurs et trois réglages horaires sauvegardés automatiquement par appareil; autorisation iOS affichée uniquement si nécessaire. Boutons de test et désactivation globale retirés de l’interface, désabonnement à la déconnexion conservé. Aucun changement serveur ou Plaid.


## 3.10 — autorisation contextuelle
Suppression du bouton d’autorisation. Le premier interrupteur activé demande directement la permission iOS et inscrit uniquement la catégorie choisie. En cas de refus, l’interrupteur revient à l’état désactivé; une autorisation déjà refusée doit être rétablie dans iOS. Aucun changement serveur.


## 4.0 — socle de refonte
Système visuel commun, navigation par icônes, transitions légères, tâches et notes à création sur demande, menus d’actions, cochage optimiste, conversation plus éditoriale. Pas de modification de schéma ni d’intégration bancaire. Tests de syntaxe uniquement; validation physique iOS nécessaire. Les pages sont toujours recréées à la navigation; persistance des brouillons et véritable optimisation du clavier restent à traiter.


## 4.1 — continuité des écrans
Agent, notes et tâches conservés en mémoire pendant la session; brouillons, contexte et position de lecture restent accessibles. Les autres pages sont recréées pour éviter des données obsolètes. Les listes se rechargent après 15 secondes en revenant si aucun formulaire n’est ouvert. Le clavier utilise VisualViewport et masque la navigation pendant la saisie; validation iOS nécessaire. Les écrans conservés sont supprimés à la déconnexion ou au changement d’utilisateur. Aucun stockage local supplémentaire des brouillons. Aucun changement Supabase.


## 4.2 — interactions et fiabilité
Menus d’options en panneaux modaux communs, fermeture au changement de page, protection des requêtes contre une session remplacée pendant leur exécution, reprise du chargement de l’agent après échec, raccourcis de conversation reconnus, rappels horaires explicites en langage naturel. Pas de changement de données ni de service externe. Tests syntaxiques et parseur; rendu iOS à vérifier.


## 4.3 — gestes et actions conversationnelles
Fermeture du panneau contextuel par glissement du haut du panneau (distance ou vitesse), confirmation d’ajouts et de changements de tâches directement dans le chat, modification explicite d’une tâche du jour si son titre correspond exactement et uniquement. Annulation des confirmations au changement de page. Aucune IA externe ni changement Supabase. Test du moteur de gestes et de l’interprétation; validation physique iPhone restante.


## 4.4 — corrections issues de la validation iPhone
Demandes de suppression de conversation reconnues explicitement, confirmation dans le chat, suppression limitée à agent_messages. Affichage optimiste des messages, états vides dédiés, domaines en liste, formulaires masqués jusqu’à l’ajout ou modification. Aucun changement Supabase ni Plaid. Validation physique suivante nécessaire.


## 5.0 — direction visuelle
Mascotte vectorielle originale, en-tête centré, navigation monochrome, objectifs en liste ouverte, conversation plus calme et composants proches des références iOS. Version déplacée dans les paramètres. Aucun changement serveur. Rendu physique à valider.


## 5.1 — personnage animé validé
Portrait approuvé par l’utilisateur, redimensionné en atlas WebP 224×448 : sourire original et variante yeux ouverts issue des concepts précédents. Animation 2D locale (clignements et inclinaison légère de la tête, corps et cercles fixes), horloge commune, maximum 30 i/s, arrêt hors écran et en arrière-plan, respect de la réduction des animations. Aucun service externe ni changement Supabase. Le fichier d’affichage est accessible sur GitHub Pages; aucun enregistrement juridique de marque ou de droit d’auteur n’a été effectué. Validation physique iOS à faire.


## 5.2 — cadrage du visage
Zoom fixe de 1,54× centré vers le haut du portrait, dans les deux cercles existants. Clignements et mouvements conservés, aucun changement de taille ou de position du cercle.


## 5.3 — mouvements au repos
Remplacement du balancement permanent par des mouvements ponctuels, espacés, et retour au centre. Clignements brefs espacés de façon variable. L’atlas 224 px reste en usage; les mouvements sont des déformations 2D, pas encore un déplacement indépendant des pupilles ni une animation 4K. Aucun changement serveur.


## 5.4 — portrait rapproché et regard indépendant
Portrait 768×768 WebP agrandi à partir du cadrage retouché, yeux redessinés en calques Canvas, pupilles indépendantes, clignements progressifs et mouvements de tête retardés. Intervalles pseudo-aléatoires, retour frontal, cercle fixe, animation limitée à 30 i/s et suspendue hors écran. La source n’est pas une image 4K native; pas de rendu 3D ni de validation physique iPhone. Aucun changement Supabase.


## 6.0 — refonte conversationnelle
En-tête compact avec mascotte existante, navigation par libellés et menu bas accessible, suggestions de démarrage en liste, conversation aérée, composition compacte, édition de notes sans libellés, tâches et domaines en listes, icônes SVG communes. Correction du retour Ma vie depuis un domaine et du défilement des paramètres. Aucun changement des données, des connexions, ni du moteur de la mascotte. Contrôles syntaxiques seulement; validation iPhone nécessaire. Les anciens styles restent en place comme base de compatibilité.


## 6.1 — écran Agent uniquement
Menu latéral avec décalage de l’écran et accès paramètres en bas, bulles de conversation, en-tête centré, saisie proche du clavier via VisualViewport. Barre de navigation masquée au focus. Les autres écrans gardent leur présentation 6.0. Pas de changement de données. Validation iPhone nécessaire.


## 6.2 — discussions parallèles
Historique principal inchangé (thread_id NULL), discussions séparées synchronisées dans agent_threads, filtrage par propriétaire et clé étrangère composite. Recherche locale des titres, nom automatique au premier message, création depuis le menu. Changement de discussion bloqué pendant une réponse. Brouillon non enregistré non conservé lors du changement de discussion. Zoom bloqué autant que Safari le permet, scroll Agent verrouillé lorsque menu ouvert. Aucun changement visuel des autres pages.


## 6.3 — verrouillage du défilement du menu
Un seul conteneur vertical pour les onglets et discussions; pied du menu fixe. Verrouillage du document et de l’écran Agent à sa hauteur et position initiales, sauvegarde/restauration du scroll, arrêt de l’auto-scroll clavier tant que le menu est ouvert. Aucun changement des autres écrans ni des données. À valider sur Safari iOS.


## 6.4 — démarrage sans flash de connexion
Formulaire de connexion masqué dès le HTML, écran de lancement neutre pendant la restauration sécurisée. Session valide : accès Agent (ou destination explicite d'une notification). Session absente/invalide : connexion. Erreur réseau temporaire : réessayer sans présenter le formulaire. Aucun changement des jetons, de Supabase ou des autres pages.


## 6.5 — contrôles translucides Agent
Contours fins, reflets internes, fond translucide avec flou, barre d’onglets sans texte visible (libellés accessibles conservés), champ de saisie et boutons du menu harmonisés. Aucun ajout de microphone ou d’appel sans fonctionnalité. Aucun changement du moteur, des données ou des autres pages. Rendu iOS à vérifier.


## 6.6 — saisie extensible
Champ de message compact puis élargi sur toute sa largeur lorsque le texte passe sur plusieurs lignes, flèche d’envoi bleu clair en bas à droite, aucun bouton + ou micro. Mesure du contenu réel (retours automatiques et manuels), hauteur plafonnée selon le viewport, défilement interne pour les longs textes, espace réservé dans le chat selon la hauteur du compositeur. Aucun changement des données ni des autres pages. Validation physique iOS nécessaire.


## 6.7 — positionnement clavier Agent
Un seul contrôleur pour le viewport Agent, ancrage de la coque à la hauteur et au décalage visibles, verrouillage temporaire du document, suppression du défilement automatique au simple focus, champ de saisie à 2 px du bord visible. La barre d’assistance native iOS ne peut pas être masquée de façon fiable par une PWA. Validation sur iPhone nécessaire.


## 6.8 — régression connexion
Corrige la boucle potentielle du MutationObserver du clavier qui réécrivait class même hors Agent, monopolisation de la boucle d’événements. Nettoyage explicite des verrous de viewport à la déconnexion, gestes limités à l’application ouverte, champs de connexion accessibles. Aucun changement d’authentification serveur. Validation iPhone à faire.


## 6.9 — navigation commune
Les cinq onglets partagent le même en-tête avec mascotte animée, menu latéral, accès paramètres et barre d’icônes translucide. Le menu indique la page ou discussion active et verrouille le défilement de la page derrière lui. Les paramètres conservent leur écran indépendant; le compositeur et le clavier Agent restent spécifiques au chat. Aucun changement de données. Validation iPhone nécessaire.


## 6.10 — chrome flottant identique
Même géométrie et positionnement de la mascotte, du bouton menu et de la navigation sur tous les onglets; contenu des quatre pages défilant derrière le chrome translucide avec marges de sécurité. Aucun changement de données ou de logique métier. Validation iPhone nécessaire.


## 6.11 — titres sans doublons
Masquage visuel des titres principaux redondants dans Notes, Tâches, Objectifs et Ma vie. La capsule sous la mascotte reste visible; sous-titres, actions de création et titres des sections internes conservés.


## 6.12 — défilement utile uniquement
Document verrouillé pendant l’utilisation de l’application, coque fixe hors saisie et menu, défilement réservé au contenu réel. L’accueil Agent vide occupe uniquement l’espace disponible entre en-tête et compositeur, sans marges de défilement artificielles. Notes et autres pages gardent leur défilement natif en cas de débordement. Aucun changement de données. Validation iOS nécessaire.


## 6.13 — icône de la PWA
Portrait original du personnage, PNG opaque 180×180 pour Apple touch icon et favicon, image WebP haute définition pour le manifeste. Aucun changement d’identité de la PWA, de session ou de données. Le raccourci iOS existant peut conserver son ancienne icône jusqu’à sa réinstallation.


## 6.14 — mascotte noire et or
Icône PNG 180×180 à fond transparent; portrait WebP 384×384 avec cercle doré partagé par les cinq pages et le lancement. Déformation locale des pixels d'origine pour clignements, regard, sourcils et sourire; une seule horloge, 24 images/s maximum, arrêt hors écran ou onglet masqué, réduction des animations respectée. Les états réflexion, compréhension reconnue, clarification et erreur sont liés à l'analyse existante, pas à une estimation probabiliste. Les expressions reviennent au calme après quelques secondes. Aucun changement de données, connecteurs ni coûts. Validation visuelle iPhone requise.


## 6.15 — tâches conversationnelles, clavier et mascotte
Conserve le titre, la date, la fréquence et le rappel pendant les clarifications; dates françaises et moments de journée; demande une heure explicite, confirmation avant création. Rappels avancés non pris en charge. Dernier message visible à l’ouverture du clavier; défilement manuel possible. Masque circulaire du portrait pour limiter le noir au bord doré.


## 6.16 — compréhension conversationnelle
Rappels exprimés en langage courant (après 15 h, au courant de la journée, minimum) : proposition de l’heure borne explicitement soumise à confirmation. Conservation du brouillon et séparation des échanges sociaux des écritures. Réutilisation prudente des alias de consultation enseignés, avec une faute d’un caractère unique. Aucun apprentissage autonome de commandes d’écriture, aucun LLM, aucune garantie de compréhension générale. Pas de réseau pour les clarifications structurées et échanges sociaux.


## 6.17 — laboratoire d’intelligence
Centre dans Paramètres > Intelligence. Classificateur statistique local entraîné sur un corpus synthétique versionné, examens distincts, scores et erreurs réels. Propose seulement une clarification pour une intention inconnue; aucun déclenchement automatique d’action. Pas de modèle génératif, pas d’entraînement neuronal, pas de Cloudflare ou Desjardins, pas de données personnelles dans le corpus. Entraînement à la demande, aucun processus permanent.


## 6.18 — laboratoire adaptatif parallèle
Deux Web Workers exécutent les variantes d’entraînement et examens par discipline, avec repli séquentiel. Validation indépendante identifie les points faibles, pratique synthétique additionnelle; promotion uniquement si amélioration sans perte sur les examens et abstention correcte. Résultats et plan synthétique sauvegardés localement, sans données personnelles. Le classificateur ne propose que des clarifications; aucun accès aux actions. Pas d’entraînement neuronal ni de processus permanent hors application. Cloudflare et Desjardins restent en pause.


## 6.19 — centre serveur
Supabase Cron appelle une Edge Function authentifiée par un secret Vault toutes les deux minutes. Deux variantes par cycle, 64 variantes au maximum sur le corpus actuel; arrêt des calculs à épuisement. Les résultats synthétiques sont en lecture seule pour les comptes authentifiés; aucune donnée personnelle, pas de Cloudflare, pas de Desjardins. Promotion sans régression sur validation et examens. Tableau de bord avec résultats serveur actualisés toutes les 15 secondes uniquement à l’écran visible, synchronisation du plan approuvé au démarrage et au besoin dans l’agent. Aucun entraînement continu sur iPhone. Il reste à étendre le corpus et à développer un véritable modèle neuronal. Les limites et disponibilités du forfait existant restent applicables.


## 6.20 — recherche adaptative et contrôle renforcé
Le centre Supabase évalue jusqu’à 1 024 combinaisons de profils de confiance et de disciplines, avec génération de phrases synthétiques dans certains profils. Les disciplines en difficulté sont prioritaires. 40 examens historiques, 18 validations et 22 contrôles supplémentaires exclus de l’entraînement. Certains examens historiques étaient présents dans le corpus; les profils de séparation stricte sont expérimentés sans régression obligatoire. Une promotion exige au moins une amélioration, aucune régression et toutes les abstentions de sécurité correctes. Le client installe seulement le plan approuvé, et les suggestions n’exécutent aucune action. L’apprentissage est borné et peut se stabiliser; pas de modèle neuronal général, pas d’apprentissage autonome de faits externes ni de données personnelles, ni de Cloudflare.


## 7.0 — laboratoire neuronal
Réseau dense 96 entrées, 16 neurones cachés, 7 sorties, rétropropagation et corpus synthétique distinct des examens exacts. Deux variantes statistiques et un candidat neuronal (quatre seuils) par cycle; 256 graines au maximum. Activation atomique du meilleur hybride dans le rapport Supabase, précédent réseau conservé, synchronisation en lecture seule dans l’agent. Les suggestions restent confirmées par l’utilisateur. Ni LLM général ni apprentissage documentaire autonome dans cette version.


## 7.1 — bibliothèque documentaire autonome
Une notion publique par cycle, 29 sujets et sept domaines. Extraits Wikipédia datés, attribués et liés à une révision; validation structurelle, pas de validation scientifique indépendante. Échec : conservation des documents antérieurs, nouvelle tentative après six heures; succès : révision après sept jours. Aucune donnée privée envoyée. La bibliothèque est consultable par correspondance de notions; les documents ne modifient ni les poids du réseau ni les autorisations. La recherche continue après la fin des examens neuronaux.


### Cadence V7.2
Le job existant `agent-training-cycle` est réglé à `30 seconds` avec `cron.alter_job`. Les limites du programme et le contrôle de promotion restent inchangés. Le téléphone conserve son intervalle d’affichage de 15 secondes. Retour à la cadence précédente : `select cron.alter_job(job_id := (select jobid from cron.job where jobname = 'agent-training-cycle'), schedule := '*/2 * * * *');`.


## 7.3 — compréhension documentaire
Les demandes sur les propres connaissances de l’agent passent avant les intentions personnelles. Détection tolérante aux fautes, inventaire multithème, suivi de contexte documentaire, explication d’une notion à partir d’une source enregistrée. Aucune mutation personnelle via ce chemin. Les réponses restent composées à partir de modèles de texte et de documents, sans LLM général.


## 7.4 — multivariantes adaptatives
128 profils × 64 combinaisons = 8192 configurations statistiques. 2048 candidats neuronaux maximum avec six largeurs, quatre durées et quatre taux d’apprentissage. Jusqu’à 16 configurations statistiques et 8 réseaux par appel, arrêt adaptatif à 350/850 ms entre candidats, réutilisation des poids du meilleur réseau lorsque compatible. Les anciens modèles restent lisibles et les promotions exigent les 80 contrôles sans régression. Les modèles ont encore une seule couche cachée. Aucun calcul d’entraînement sur le téléphone.


## 8.0 — conversation documentaire et apprentissage personnel
Reconnaissance d’intentions publiques avec normalisation de formulations françaises/québécoises, rapprochement limité des mots, contexte documentaire rétabli depuis les messages, synthèses de plusieurs documents, exemples d’application et relations pédagogiques écrites à l’avance. Réutilisation des corrections explicites tirées de l’historique privé (recherche bornée des leçons explicites entre discussions), sans nouveau stockage ni envoi de texte personnel aux sources publiques. Les corrections restent des intentions documentaires, jamais des commandes. Tests synthétiques de régression exécutés sur Supabase à chaque cycle. Pas de LLM génératif actif, pas d’ajustement des poids sur les conversations personnelles ; les réponses sont composées de règles, de documents et d’exemples. Les anciens moteurs d’actions restent soumis à leurs confirmations.


## 8.1 — modèle génératif externe (opt-in)
Passerelle `agent-language` protégée par Auth et propriétaire configuré, quota atomique 100 appels/jour, 700 jetons de sortie, 6 messages récents maximum. Fournisseur choisi via secrets Edge Functions `AGENT_LLM_PROVIDER` (`openai` ou `huggingface`), `AGENT_LLM_KEY`, `AGENT_LLM_MODEL` (identifiant servi par le fournisseur, facultatif pour OpenAI), `AGENT_LLM_OWNER` (UUID du propriétaire depuis Auth). Aucune clé client. Consentement local par compte dans Paramètres > Intelligence. Les documents publics pertinents sont sélectionnés côté serveur et ajoutés au contexte, sans outils ni mutations; les anciennes fonctions restent séparées. Aucun envoi en mode mémoire suspendue ou temporaire. Un échec du fournisseur revient au moteur existant. Les appels au modèle peuvent être facturés; aucun entraînement continu de ses poids. Les corrections et connaissances du centre restent utilisables. Déployer la fonction avec verify_jwt=true; appliquer quota.sql via migration. Vérifier le modèle et les conditions de traitement des données du fournisseur avant activation.


## 8.2 — premier étudiant autonome
Modèle autoregressif statistique conditionnel à transitions de mots apprises (ordres 1/2, échantillonnage variable), 128 candidats maximum, 4 par cycle, conservation du meilleur candidat et sauvegarde précédente. Examen synthétique fixe avec abstentions; activation limitée aux réponses sociales approuvées, aucun accès aux données ni actions. Le moteur documentaire et les actions existantes restent prioritaires, modèle externe facultatif seulement en repli. Ce prototype n’est ni un transformer ni un LLM général. Qwen non connecté; aucune distillation externe ni entraînement sur les conversations privées. Les poids sont conservés dans report.student et l’inférence bornée sur le client ne lance pas d’entraînement. Les examens servent à la sélection, pas à estimer la performance réelle indépendante.


## 8.3 — compétences quotidiennes réelles
Date, jour, heure, demain et hier calculés à partir de l’horloge et du fuseau local de l’appareil; salutations naturelles. Route prioritaire en lecture seule, y compris en mode temporaire. Les deux formulations de la capture font partie des tests. Pas de nouvelle capacité générale ni de fournisseur externe activé. Les compétences temporelles ne doivent pas être déduites des poids du modèle.


## 9.0 — refonte généraliste
Archive `archive/v8.3`; ancien cron désactivé, état conservé. Nouveau routeur `agent-v9` avec modèle compatible tool calling (OpenAI ou Hugging Face), recherche Brave facultative, horloge Toronto, propositions validées de tâches récurrentes, notes, objectifs et budget. Confirmation client avant écriture et RLS existante. Lectures privées affichées temporairement, non envoyées au modèle. Consentement distinct par compte; 12 messages récents maximum; quota 100 appels modèle/jour, 3 appels par demande. Pas de suppression, édition, transaction ou entraînement des poids. Secrets Edge Function: AGENT_LLM_PROVIDER, AGENT_LLM_MODEL (support tool calling), AGENT_LLM_KEY, AGENT_LLM_OWNER (UUID Auth), AGENT_SEARCH_KEY (Brave). Aucun fournisseur activé sans configuration. L’ancien moteur reste uniquement pour la confidentialité et mode temporaire. Tests contractuels synthétiques; test fournisseur à effectuer après configuration.
