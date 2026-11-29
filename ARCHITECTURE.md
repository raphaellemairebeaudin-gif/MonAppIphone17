# Architecture de MonAppIphone17

PWA sans framework, hébergée sur GitHub Pages. Supabase est la source principale des données.

## Modules
- app.js : navigation, cycle de vie et gestes globaux.
- db.js : authentification, cache local, opérations Supabase et profil.
- ui.js : composants et utilitaires partagés.
- view-profile.js : composition de l’accueil et état d’édition.
- home-gallery.js : cycle de vie et catalogue de la galerie.
- home-drag.js : gestes de déplacement et nettoyage des écouteurs.
- home-widget-face.js : rendu partagé des widgets.
- home-widgets.js : catalogue et calcul des informations des widgets.
- home-layout.js : calcul pur des positions, collisions et migration de grille.
- view-train.js, view-notes.js, view-supp.js : domaines métier.
- view-budget.js, view-budget-extra.js, view-budget-banks.js : finances.
- view-settings.js : réglages et actualisation.
- style.css puis style-home.css : ordre de cascade à préserver. Le second contient aussi des règles globales historiques; ne pas les supprimer sans tests.
- sw.js : cache et mise à jour.

## Principes
Accueil personnalisable comme centre de contrôle. Ne pas intégrer de nouvelles pages sans accord. Conserver le défilement natif de la galerie. Préférer les réponses visuelles immédiates et les sauvegardes asynchrones fiables. Les données de compte et la disposition doivent rester synchronisées avec Supabase.

## Validation avant publication
Vérifier les imports, les ressources du service worker, la migration des dispositions, les collisions et limites de grille, les gestes sur iPhone, la connexion et la restauration des données. Ne pas effacer les données utilisateur lors d'une mise à jour. Mettre à jour les références de version de index.html, sw.js et view-settings.js ensemble.
