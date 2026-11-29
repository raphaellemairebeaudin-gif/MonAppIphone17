# Architecture — MonAppIphone17

PWA sans framework sur GitHub Pages. Supabase reste la source principale des données.

## Organisation

```text
src/app.js
src/core/db.js
src/core/config.js
src/core/ui.js
src/features/home/view.js
src/features/home/widgets.js
src/features/home/layout.js
src/features/home/drag.js
src/features/home/gallery.js
src/features/home/widget-face.js
src/features/training/view.js
src/features/notes/view.js
src/features/budget/view.js
src/features/budget/investments-salary.js
src/features/budget/banks.js
src/features/supplements/view.js
src/features/settings/view.js
styles/base.css
styles/home.css
index.html
sw.js
manifest.json
```

## Responsabilités
- src/core : données, configuration et composants partagés.
- src/features : modules métier indépendants.
- src/features/home : catalogue, moteur de placement, galerie, gestes et rendu des widgets.
- styles : base historique puis règles récentes; conserver cet ordre de cascade.
- index.html, sw.js, manifest.json : points d’entrée PWA, à la racine pour préserver le périmètre du service worker.

## Standards
Préserver le défilement natif iOS, les réactions immédiates et la synchronisation Supabase. Ne pas ajouter de navigation sans accord. Tester les imports, la grille, les gestes, le cache et la restauration des données. Mettre à jour ensemble index.html, sw.js et src/features/settings/view.js. Ne jamais effacer les données utilisateur lors d’une mise à jour.

## Navigation v231
Le tiroir latéral et son geste d'ouverture sont supprimés du shell. Les pages principales reviennent à l'accueil; les sous-pages conservent leur retour contextuel et un accès direct à l'accueil. Le geste de retour de l'éditeur Notes reste actif.
