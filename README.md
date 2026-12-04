# Mon espace — 1.0
PWA personnelle, fondations. GitHub Pages, Supabase Auth. Aucun fournisseur IA ni service payant activé. Les écrans des futurs modules sont explicitement indiqués comme non disponibles.

## Sécurité
Session en mémoire uniquement : reconnexion après rechargement, aucune conservation de jeton dans localStorage. Pas de cache de données privées. CSP restrictive, aucune dépendance externe, rendu texte via textContent. La clé Supabase publique reste dans src/core/config.js. Ne jamais commiter de secret. Les données existantes ne sont pas modifiées. Avant tout accès aux tables, vérifier les politiques RLS et tester avec deux utilisateurs. Les futures actions IA devront passer par un serveur, avec autorisations minimales et quotas stricts.

## Vérifications
Tester la connexion avec un compte existant, la déconnexion, la navigation, l'expiration et l'installation iOS. Pas de fonctionnalité hors ligne privée pour cette version. Les icônes PNG iOS et les tests navigateur restent à valider.
