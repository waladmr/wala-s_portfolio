# Règles du projet Yousfi Academy

- Ne jamais reconstruire l'application depuis zéro ni supprimer une fonctionnalité existante.
- Ne jamais remplacer Supabase.
- Ne jamais exposer de secret ; ne jamais utiliser la clé `service_role` côté site.
- Ne jamais inventer de tables ou d'identifiants sans inspecter le projet (`supabase/*.sql`).
- Ne jamais appliquer de SQL sur la production sans validation explicite ; faire une sauvegarde avant toute migration.
- Ne jamais afficher du contenu utilisateur en HTML exécutable (`textContent` ou échappement systématique).
- Ne pas prétendre qu'une fonctionnalité marche si elle n'a pas été testée : dire « testé » ou « non testé ».
- Construire de vraies fonctionnalités, pas des interfaces simulées.
- Composants réutilisables, code propre, modifications documentées (`supabase/LISEZMOI.md`).
- Respecter les quotas gratuits (Supabase Free, GitHub Pages).
- Pas de commentaires dans le code ni de textes d'aide gris dans l'interface.
- Toute nouvelle phrase de l'interface passe par `t()` et reçoit sa traduction en, es, ar dans `js/academy/academy-dict.js`.
- Les tests de la base (`supabase/tests/lancer.sh`) et de l'interface (`outils/tests/interface.js`) tournent dans GitHub Actions.
