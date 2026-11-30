# Design System — v218

## Fondation
Les variables communes résident dans `styles/tokens.css`, chargé avant base.css et home.css. Les valeurs existantes sont conservées; les nouveaux tokens de texte et d'espacement sont des standards pour les futures interfaces, pas une migration visuelle globale.

| Élément | Standard |
|---|---|
| Titre principal | 32 px, graisse 700 |
| Titre de section | 20 px |
| Texte courant | 16 px |
| Texte secondaire | 12 px |
| Zone tactile | 44 px minimum visé |
| Marge latérale | 20 px |
| Espacement grille | 12 px |
| Rayon carte | 20 px |
| Espacement sections | 28 px |

## Principes
- Conserver le fond et les surfaces actuels; ne pas imposer les couleurs sombres aux pages claires.
- Utiliser les tokens plutôt que de nouvelles valeurs arbitraires.
- Respecter les zones sûres iOS, la navigation à une main et la réduction des animations.
- Migrer les composants progressivement, vérifier chaque page sur iPhone.
- Ne pas modifier les données, les routes ou les gestes lors d'une migration purement visuelle.

## Contrôles — v219
Bouton standard : hauteur minimale 46 px, rayon 12 px, texte centré. Primaire : contraste fort via les couleurs du thème. Secondaire : surface de carte. Destructif : couleur danger. Icônes de navigation et fermeture : cible 44 px. Bouton flottant : 56 px. Focus clavier visible. Les outils compacts de l'éditeur de notes restent inchangés pour préserver la disposition du clavier. Les commandes ne sont pas déplacées dans cette étape.

## Cartes et conteneurs — v220
Rayon commun 20 px, padding compact 14 px, standard 16 px, détail 18 px, espacement 12 px. Bordure 1 px lorsque nécessaire; surfaces adaptées au thème, sans ombre ajoutée. Les widgets conservent leurs dimensions, leur grille et leurs gestes. Les fenêtres gardent un rayon supérieur de 22 px, la galerie 30 px. Les composants spécialisés restent à migrer lors de la refonte de leur page.

## Typographie — v221
Police système native, sans téléchargement. Accueil : titre 32 px; autres titres de page : 28 px pour conserver de la place; titres de fenêtre 20 px; sous-sections 17 px; corps 16 px; secondaire 13 px; légende 12 px. Chiffres tabulaires pour les métriques. Les styles du texte rédigé dans Notes et les dimensions compactes des widgets restent inchangés.

## Formulaires — v222
Champs étiquetés : hauteur minimale 46 px, rayon 12 px, police 16 px pour éviter le zoom automatique iOS, focus 2 px. Clavier numérique pour répétitions, décimal pour poids, montants et quantités de suppléments. Désactivation des suggestions textuelles sur les champs numériques. Style aria-invalid disponible pour les futures validations; aucune règle métier ni stratégie de sauvegarde modifiée. Les champs compacts des séries et l'éditeur de notes conservent leur disposition.

## Validation de la fondation — v223
Les marges principales utilisent le même token que l'accueil. Les styles sont chargés dans l'ordre tokens, base, home. Les modules internes et le cache PWA portent la même version. Les variantes spécialisées sont conservées jusqu'à la refonte de chaque page. Checklist appareil : démarrage, navigation, thème clair/sombre, clavier, galerie, glisser-déposer, sauvegarde et actualisation. Cette validation sur appareil reste nécessaire.

## Widgets — v224
Grille de quatre colonnes, largeurs 1, 2 et 4. Hauteur de rangée inchangée (160 px). Redimensionnement cyclique 1 → 2 → 4 → 1. Le petit format affiche la première métrique des résumés. Les positions existantes restent compatibles avec la version de grille 4.

## Contenu adaptatif — v225
Petit : titre court et première métrique. Moyen : jusqu'à deux métriques. Grand : jusqu'à quatre métriques existantes; les widgets à valeur unique gardent cette valeur. Les résumés à trois métriques utilisent trois colonnes en grand format. La galerie conserve le format par défaut de chaque widget. Aucun changement aux données ou à la hauteur de grille.

## Actions rapides — v226
Raccourcis indépendants de la surface principale, sur les widgets de 2 ou 4 colonnes de bilan et compteur entraînement, notes et inventaire. Réutilisation des formulaires existants, chargement différé, garde de navigation et double activation. Pas d'action en édition. La note ouvre son éditeur dédié. Budget différé : le bouton Confirmer du formulaire de transaction existant ne sauvegarde pas encore. Aucun changement de logique métier.

## Personnalisation et galerie — v227
Sélection explicite des tailles 1/2/4 depuis le contrôle de redimensionnement et la galerie. Recherche insensible aux accents, filtre par catégorie, aperçu par taille, ajout à la première place libre, modification de taille des widgets déjà présents sans doublon. Retrait via le mode édition. Les filtres restent dans le scroller natif existant; le catalogue est redessiné uniquement si son contenu change. Aucun changement de données métier.

## Pages dédiées — v228
Entraînement : résumé et hiérarchie des sections. Notes : création de dossier visible, compte de résultats, zones tactiles. Suppléments : résumé, recherche et protection du retrait d'une unité. Budget : confirmation fonctionnelle, validation, mouvements selon le modèle existant (paie/dépense/crédit/virement/dépôt de placement), raccourci accueil. Un dépôt de placement n'ajuste pas automatiquement un compte bancaire. Réglages : groupes, version et état des modifications locales. Éditeur de notes et schéma de données conservés. Validation réelle sur appareil et écritures de test à effectuer.

## Intégration finale — v229
Contrôles automatisés : 200 configurations de grille à 17 widgets sans chevauchement, trois densités de contenu, syntaxe des modules, dépendances internes et ressources PWA. Corrections : aucune suppression automatique des séances planifiées passées, protection des notifications de sauvegarde contre les erreurs de rendu, galerie accessible depuis un accueil vide, nettoyage du déplacement, calcul des placements, installation du cache refusée si une ressource manque. Synchronisation manuelle dans Réglages. Restent à valider sur iPhone : démarrage connecté/hors ligne, clavier, gestes, sauvegardes réelles, récupération et mise à jour. Aucun test sur les données personnelles de production.

## Refonte graphique v230
Fond existant partagé par les quatre sections, palette sombre fumée, cartes et boutons cohérents, résumés avec icônes, champs et feuilles modales assortis. Éditeur de notes sur fond sombre uni pour préserver la lisibilité et les contraintes clavier. Aucun changement de données ni de navigation. Validation visuelle iPhone à effectuer.

## v232 — nouvelle direction
Interface claire/sombre système, surfaces neutres, navigation à cinq onglets, page Aujourd’hui en listes. Les anciennes préférences de widgets restent stockées mais ne sont plus utilisées. Les données métier et le schéma restent inchangés. Validation iPhone requise.

## v234
Actions principales explicites, historique gym extensible, listes de notes et suppléments groupées, comptes en liste verticale. Validation des quantités et verrouillage de sauvegarde des suppléments. Aucun changement de schéma.

## v235
Réglages globaux avec retour, création flottante unique, carte musculaire SVG indicative à 48 h, catalogue initial de 24 exercices, séance libre avec chronomètre et repos 90 s. Brouillon en mémoire uniquement. Pas de modèle 3D.

## v236
Collage dans les notes : champ JSON facultatif, six photos JPEG compressées (110 000 caractères chacune), déplacement tactile, taille et ordre des calques. Aucun changement de schéma. Photos synchronisées avec la note, pas de stockage externe. Limites choisies pour réduire le poids du cache local.

## v237
Photos directement dans le texte enrichi, déplacement par glissement entre positions du texte et alignement horizontal, taille par menu tactile. Conversion des anciens collages à l'ouverture. Pas de superposition libre.

## v238
Photos libres superposables dans la note, gestes pointer à un et deux doigts, position et largeur persistantes. Suppression par menu contextuel. Validation syntaxique uniquement.

## v239
Neutralisation du focus texte lors des interactions avec les photos, sans bloquer les événements pointer multitouch. Validation syntaxique.

## v241
Commandes photo superposées, non sérialisées; suppression confirmée, lien HTTP(S) facultatif enregistré sur l'image, ouverture externe via target=_blank (comportement dépendant d'iOS). Validation syntaxique.

## v242
Ordre des calques photo et commandes apparié : chaque image recouvre les commandes des images inférieures. Ordre DOM conservé à la sauvegarde.

## v243
Pas de plafond numérique de photos; commandes visibles uniquement sur la sélection; barre de formatage visible uniquement au focus du corps de note. Les limites de stockage restent applicables.

## v244
Inventaire suppléments vertical avec photos importées, étoiles 0–5, seuil fixe 10, alertes visuelles accueil et inventaire. Anciennes évaluations conservées (aimé=5, moins aimé=2, neutre=0 en affichage). Pas de notification push.

## v245
Cartes suppléments : aperçu note deux lignes, quantité alignée à droite au-dessus des étoiles, actions conservées.

## v246
Quantité mise en avant (36px), unité secondaire, aperçu de note ajusté à la hauteur disponible par ResizeObserver.
