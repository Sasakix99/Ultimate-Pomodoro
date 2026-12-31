# Challenge lecture

L’onglet est réservé aux comptes existants `ab` et `moaad`. La première
validation démarre une période commune de 30 jours. Les jours sont calculés
côté serveur en UTC. Une validation est définitive et unique par compte et jour.

Le bouton « Valider ma lecture du jour » est réservé au compte connecté.
Les cases validées reprennent exactement le vert `#22C55E` de l’anneau du
Pomodoro, avec une coche blanche. L’application ne possède pas de mode test.

Chaque carte possède une plante centrée sous les actions. Elle évolue à chaque
jour réellement validé : graine, germination, pousse, arbuste puis arbre.
Sa croissance dépend des jours réussis, et non du nombre de jours écoulés.
Lors d’une validation, les cases réussies se rallument dans l’ordre ; à l’arrivée
sur la case du jour, les confettis partent et la plante grandit. Seule la case
du jour conserve ses flammes. Le livre possède la même animation de feu SVG,
avec plusieurs couches de flamme et des braises ; aucun emoji de feu n’est utilisé.
Les animations respectent la préférence système de réduction des mouvements.

Les cartes sont synchronisées par un signal Supabase Realtime sans données
personnelles. Chaque signal déclenche une lecture authentifiée. Une relecture
toutes les 10 secondes permet de récupérer un message manqué ou un changement
de jour. Les connexions sont nettoyées à la fermeture de l’onglet et au logout.

## Base de données

`database/reading_challenge.sql` contient le schéma complet de la fonctionnalité
pour une installation neuve. La base connectée a déjà reçu les migrations
`add_shared_reading_challenge` et `pin_reading_challenge_membership` ; ne pas
réexécuter le fichier sur cette base.

L’application utilise historiquement une connexion username/mot de passe
personnalisée, sans session Supabase Auth. L’API du challenge vérifie le mot de
passe à chaque appel et calcule elle-même le compte et la date à valider.
Les tables privées ont RLS activé et aucun accès `anon`/`authenticated` ; seul
le RPC avec vérification de mot de passe peut les lire ou écrire. Le rôle
`SECURITY DEFINER` de cette API est nécessaire à ce modèle de connexion.
L’alerte du linter sur l’exécution du RPC par `anon` est donc attendue, tout
comme l’absence de policies sur les tables privées volontairement inaccessibles.

Les deux identités et leurs empreintes de mot de passe sont figées dans
`challenge_private.reading_participants` à la création. Si une fonction de
changement de mot de passe est ajoutée ultérieurement, elle devra aussi mettre
à jour cette table privée. Les mots de passe restent uniquement en mémoire
côté navigateur pendant la connexion et sont effacés à la déconnexion.

La revue a aussi relevé une configuration préexistante à traiter séparément :
`profiles`, `timer_state` et `focus_history` n’ont pas RLS activé. Cette
fonctionnalité ne change pas leurs accès. La migration vers Supabase Auth et
des policies par propriétaire nécessite de faire évoluer la connexion et les
requêtes existantes ensemble pour éviter de bloquer les utilisateurs.
Voir [la documentation Supabase sur RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Vérification

Exécuter `node --test tests/challenge.test.cjs` et `node --check challenge.js`.
Les tests couvrent les restrictions de comptes, les deux heatmaps, le streak,
l’unicité de validation dans l’interface, la réception d’un rafraîchissement
et l’évolution de la plante au premier et au trentième jour validé.

Des vérifications transactionnelles en base ont également contrôlé les droits,
le refus d’un mauvais mot de passe, le démarrage commun, l’unicité quotidienne,
l’absence d’écriture pour l’autre participant et la fin après 30 jours. Elles
ont été annulées : aucune validation de test n’a été conservée.

