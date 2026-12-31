# Challenge lecture

L’onglet est réservé aux comptes existants `ab` et `moaad`. La première
validation démarre une période commune de 30 jours. Les jours sont calculés
côté serveur en UTC. Une validation est définitive et unique par compte et jour.

Le bouton « Valider » est réservé au compte connecté.
Les cases validées reprennent exactement le vert `#22C55E` de l’anneau du
Pomodoro, avec une coche blanche. L’application ne possède pas de mode test.

Chaque carte possède un mage en lévitation continue, à la place de la plante.
Le niveau 0 est l’apparence initiale ; chaque journée validée fait progresser
exactement d’un niveau, jusqu’à 30. Les journées manquées ne font pas avancer
l’avatar. Chaque compte a 31 illustrations distinctes : tenue et musculature
évoluent à chaque étape. AB est un mage noir dont les coiffures passent de
l’afro aux twists, aux tresses puis aux locks ; Moaad conserve le visage du
modèle de jeu vidéo retenu. Chaque mage a son grimoire flottant.

L’aura, les particules et la lévitation sont animées en CSS en continu.
À la validation, la heatmap se rallume, l’énergie se concentre, puis l’apparence
suivante arrive dans un éclat d’énergie avec les confettis. Les mises à jour du
même état ne reconstruisent pas les personnages et ne relancent donc pas leur
lévitation. Une validation reçue de l’autre compte déclenche aussi sa transition.
Les animations respectent la réduction des mouvements du système.

Les six planches PNG RGBA sont dans `assets/challenge/` (grilles 4 × 3).
`challenge-avatars.js` décrit les 31 niveaux et choisit la case correspondante.
Les illustrations sont originales, créées avec l’outil intégré Imagegen ; les
prompts complets sont conservés dans `assets/challenge/prompts.json`.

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
et les 62 états, les limites des planches, la continuité de la lévitation et les niveaux 1 et 30.

Des vérifications transactionnelles en base ont également contrôlé les droits,
le refus d’un mauvais mot de passe, le démarrage commun, l’unicité quotidienne,
l’absence d’écriture pour l’autre participant et la fin après 30 jours. Elles
ont été annulées : aucune validation de test n’a été conservée.

