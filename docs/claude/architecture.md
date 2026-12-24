# Architecture et stack

## Stack imposée

| Couche | Choix | Interdit / écarté |
|---|---|---|
| Langage | JavaScript, modules ECMAScript (`"type": "module"`, [ADR 0001](../adr/0001-esm-modules.md)) | TypeScript, CommonJS |
| Serveur | Node.js 26 + Express | — |
| Rendu | HTML généré côté serveur | Frameworks SPA (React, Angular), React Native, Flutter, low-code |
| CSS | Tailwind CSS **v3.4** | Tailwind v4 (exige Safari 16.4, exclut iOS 15), Bootstrap, **DSFR** |
| PWA | manifeste + service worker, installation facultative (nécessaire aux notifications sur iPhone) | Applications natives, stores |
| Base | PostgreSQL, SQL direct via le module `pg` | **ORM**, MySQL, SQLite |
| Tests | `node:test`, lancés par `node --test` | Jest, Vitest |
| Charge | script Node `scripts/load/reserve.js` (`fetch`, aucune dépendance) | outils de charge à installer |
| Notifications | Web Push avec la bibliothèque `web-push` (clés VAPID) ; e-mail SMTP pour la seule décision d'inscription (Brevo en production, Mailpit en local), [ADR 0003](../adr/0003-push-notifications-instead-of-email.md) | Serveur d'e-mail interne, service tiers de notifications (OneSignal, Firebase SDK…) |
| Local | Docker Compose **optionnel**, pour la base seulement ; procédure sans Docker dans le README | Docker en production |
| CI | GitHub Actions avec `services: postgres` | — |

- Peu de dépendances, technologies stables. Toute nouvelle dépendance est justifiée par écrit au moment de l'ajout (voir [security.md](security.md#dépendances)).
- Express étant minimal, l'authentification, les sessions, la protection CSRF et les migrations s'écrivent à la main.
- JavaScript client limité au strict nécessaire : les règles restent côté serveur. Scripts : `public/notifications.js` (abonnement de l'appareil aux notifications, impossible sans JavaScript) et `public/register-sw.js` (enregistrement du service worker, une ligne).
- Service worker (`public/sw.js`) : réception et clic des notifications push, ressources statiques (`STATIC_FILES`) et page hors ligne (`public/offline.html`) uniquement, jamais de page de données : réseau d'abord, le cache ne sert qu'en cas d'échec.

## Organisation du code (package by feature)

Arborescence **imposée**. Chaque dossier de fonctionnalité contient ses routes, ses requêtes SQL, ses pages HTML et ses tests, avec une séparation MVC à l'intérieur. Le détail de chaque fonctionnalité est dans [business-rules.md](business-rules.md).

```
src/features/accounts/        inscription, connexion, validation des inscriptions, abonnement aux notifications
src/features/declare-batch/   déclaration et suivi des lots (commerce) ; duplication non développée
src/features/reserve-batch/   lots disponibles, réservation, collecte, froid (association) ; historique non développé
src/features/late-pickup/     collecte tardive enregistrée par la Coordination
src/features/correct-batch/   correction et annulation d'un lot par la Coordination
src/features/certificates/    attestations de don
src/features/monitoring/      suivi des lots, export des indicateurs (Coordination) ; signalements non développés
src/features/expire-batches/  tâche horaire d'expiration
src/shared/                   base de données, sessions, droits par profil
src/shared/notifications/     seul module qui envoie des notifications (push, e-mail)
src/styles/                   composants CSS (gabarit, boutons, champs, lots, animations) ; tokens dans tailwind.config.js (ADR 0004)
public/                       fichiers servis tels quels : polices, photos, icônes, scripts du navigateur
scripts/                      installation, migrations, démo (`demo.js`), anonymisation (`anonymize.js`), test de charge
```

### Règles de dépendance

- **Un dossier de `src/features/` n'importe jamais le contenu d'un autre.** Tout ce qui est partagé passe par `src/shared/`.
- Chaque feature écrit ses requêtes SQL ; seul `src/shared/` ouvre les connexions et les transactions (pool `pg`, `withTransaction`) ([ADR 0002](../adr/0002-sql-in-features-db-in-shared.md)).
- Seul `src/shared/notifications/` parle aux services de push et d'e-mail. Les features lui donnent les comptes destinataires ; il retrouve leurs appareils abonnés. Le canal (e-mail, SMS) doit pouvoir changer sans toucher aux règles métier.
- La libération d'une réservation (`reserve-batch`, `correct-batch`) et la réémission d'une attestation (`correct-batch`, `late-pickup`) passent par des fonctions exposées dans `src/shared/`. `expire-batches` passe les lots à `EXPIRED` via `src/shared/`.
- Style : couleurs uniquement par tokens (`bg-primary`, `text-danger`…) et composants de `src/styles/` (`btn`, `field`, `notice`…), jamais de couleur brute dans une page ([ADR 0004](../adr/0004-design-tokens-and-css-components.md)).
- Tout écart à cette arborescence se signale à l'utilisateur.

## Construction de l'application

- Une fonction construit l'application Express à partir de ses dépendances : base, notifications, horloge. Le serveur réel lui passe le pool `pg`, les transports SMTP et Web Push, et l'heure système ; les tests passent une base de test, des transports en mémoire (e-mail et push) et une horloge contrôlée.
- La tâche du planificateur est une fonction qui reçoit la même base et la même horloge ; le serveur la lance toutes les heures.
- Toute règle qui dépend de l'heure lit l'horloge injectée, jamais `Date.now()` ni `now()` SQL.

## Autres principes

- Monolithe : application web, serveur, base. Pas de microservices ni d'orchestration.
- Le territoire est une donnée (`territory`) : **aucun lieu codé en dur**.
- Un commerce multi-sites a un compte par site. Pas de table de points de collecte ; elle devra pouvoir s'ajouter sans refondre lots ni réservations.
- Sessions stockées en base (table `session`), pour qu'un redémarrage ne déconnecte personne.
- Réponses en HTML (rendu serveur), pas en JSON. Exception : les deux actions d'abonnement aux notifications, appelées par `public/notifications.js`, répondent 204 sans contenu.
- Systèmes externes : les services de push des navigateurs (Google, Apple, Mozilla, Microsoft) et le service d'e-mail. Le Conseil départemental n'a ni compte ni accès : la Coordination lui transmet l'export des indicateurs hors plateforme.
- Paramètres par variables d'environnement, avec un fichier d'exemple sans secret : connexion à la base, `MAIL_FROM` et SMTP, clés VAPID (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`), durée de session (30 min par défaut), taille de page du suivi (50 par défaut), identifiants du premier `COORDINATOR`.
