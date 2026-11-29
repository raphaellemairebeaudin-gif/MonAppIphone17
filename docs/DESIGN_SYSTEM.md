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
