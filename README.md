# Panier Solidaire 91

Plateforme web de gestion des dons alimentaires du **Panier Solidaire 91**, réseau associatif de l'Essonne.

Les **commerces** déclarent leurs invendus sous forme de lots, les **associations** les réservent puis les collectent, et la **Coordination** supervise le réseau : validation des inscriptions, suivi des lots, attestations de don et indicateurs pour le financeur.

> **État du projet** : MVP livré en décembre 2026, démontré en local depuis le dépôt cloné (voir [Installation et lancement](#installation-et-lancement)).
> L'avancement est suivi dans les [issues GitHub](https://github.com/Tatane9360/panier-solidaire-91/issues) : la [spécification](https://github.com/Tatane9360/panier-solidaire-91/issues/1) et ses tickets.

## Sommaire

- [Le besoin](#le-besoin)
- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Architecture](#architecture)
- [Installation et lancement](#installation-et-lancement)
- [Tests et qualité](#tests-et-qualité)
- [Sécurité et données personnelles](#sécurité-et-données-personnelles)
- [Corriger une décision d'inscription](#corriger-une-décision-dinscription)
- [Contribuer](#contribuer)
- [Documentation](#documentation)

## Le besoin

Aujourd'hui, les dons passent par SMS ou appel à la coordination, un groupe de messagerie entre associations, des bons de collecte papier et un tableur mis à jour chaque mois :

- un commerce ne sait pas qui viendra chercher ses invendus ;
- deux associations se déplacent parfois pour le même lot, ou personne ne le réserve à temps ;
- un lot qui exige du froid peut partir chez une association non équipée ;
- la Coordination reconstitue à la main les attestations de don et les indicateurs trimestriels du Conseil départemental, financeur du réseau.

La plateforme centralise ce circuit, garantit qu'un lot n'est réservé que par une seule association et produit automatiquement les documents attendus.

## Fonctionnalités

### Commerce *(smartphone)*

- Déclarer un lot en trois actions au plus : nature, quantité, poids, valeur, date limite (DLC ou DDM), créneau de retrait, contrainte de froid.
- Suivre ses lots et savoir quel bénévole vient les retirer.
- Être prévenu par notification quand un lot est collecté.
- Consulter et imprimer ses attestations de don.

### Association *(smartphone)*

- Consulter les lots disponibles, filtrés selon sa capacité de froid.
- Réserver un lot de façon exclusive, même si une autre association clique au même instant.
- Annuler sa réservation, puis confirmer la collecte jusqu'à 24 h après le créneau.
- Recevoir une notification à chaque nouveau lot compatible avec sa capacité de froid.

### Coordination *(ordinateur)*

- Valider ou refuser les inscriptions.
- Suivre tous les lots du réseau, les corriger ou les annuler, avec historique et motif.
- Produire les attestations de don (numérotées `PS91-AAAA-NNNN`, jamais modifiées après émission, mécanisme « annule et remplace »).
- Exporter en CSV les indicateurs trimestriels destinés au Conseil départemental.

### Automatismes

- Expiration horaire des lots dont le créneau de retrait est dépassé.
- Notifications push en français, activées appareil par appareil depuis l'accueil ; seule la décision sur une inscription part par e-mail, le demandeur ne pouvant pas encore abonner d'appareil. Un échec d'envoi ne bloque jamais une opération.

## Stack technique

| Couche | Choix |
|---|---|
| Serveur | Node.js 26, Express, modules ECMAScript |
| Rendu | HTML généré côté serveur, Tailwind CSS v3.4 |
| Base de données | PostgreSQL, SQL direct via `pg` (sans ORM) |
| Tests | `node:test`, sur une vraie base PostgreSQL |
| Notifications | Web Push (bibliothèque `web-push`) ; e-mail SMTP pour la décision d'inscription (Mailpit en local, Brevo en production) |
| Mobile | Application web progressive (PWA), compatible iOS 15 et Android 10 ; notifications à partir d'iOS 16.4 (application ajoutée à l'écran d'accueil) et d'Android 10 |
| Intégration continue | GitHub Actions avec service PostgreSQL |

Les choix privilégient la stabilité et un minimum de dépendances : authentification, sessions, protection CSRF et migrations sont écrites sans bibliothèque tierce.

## Architecture

Monolithe organisé **par fonctionnalité** : chaque dossier regroupe ses routes, ses requêtes SQL, ses pages et ses tests.

```
src/features/accounts/        inscription, connexion, validation des inscriptions, abonnement aux notifications
src/features/declare-batch/   déclaration et suivi des lots (commerce)
src/features/reserve-batch/   lots disponibles, réservation, collecte (association)
src/features/late-pickup/     collecte tardive enregistrée par la Coordination
src/features/correct-batch/   correction et annulation d'un lot par la Coordination
src/features/certificates/    attestations de don
src/features/monitoring/      suivi des lots et export des indicateurs (Coordination)
src/features/expire-batches/  tâche horaire d'expiration
src/shared/                   base de données, sessions, contrôle d'accès
src/shared/notifications/     seul module qui envoie des notifications (push, e-mail)
scripts/                      installation, migrations, démo, anonymisation, test de charge
```

Une fonctionnalité n'importe jamais le code d'une autre : ce qui est commun passe par `src/shared/`. Les choix structurants sont consignés dans [`docs/adr/`](docs/adr/).

## Installation et lancement

### Prérequis

- Node.js 26 et pnpm : `npm install -g pnpm@10.18.3` (version indiquée dans `package.json` ; Corepack n'est plus fourni avec Node.js 26) ;
- PostgreSQL : par Docker Compose, ou installé sur le poste ;
- facultatif : Mailpit, pour lire en local l'e-mail de décision d'inscription (fourni par Docker Compose).

### Avec Docker

```sh
pnpm install
cp .env.example .env                    # puis renseigner les clés VAPID (voir plus bas)
docker compose up -d                    # PostgreSQL, base de test panier_test et Mailpit
pnpm run install:db                     # tables, Territoire pilote, premier compte Coordination
pnpm run demo                           # comptes et lots de démonstration
pnpm run build:css
pnpm start                              # http://localhost:3000
```

Les e-mails envoyés en local s'affichent dans Mailpit : http://localhost:8025.

### Sans Docker

Avec un PostgreSQL installé sur le poste, créer l'utilisateur et les deux bases attendues par `.env.example` (ou adapter `DATABASE_URL` et `TEST_DATABASE_URL`) :

```sh
psql -U postgres -c "CREATE USER panier WITH PASSWORD 'panier'" \
  -c "CREATE DATABASE panier OWNER panier" -c "CREATE DATABASE panier_test OWNER panier"
```

Puis les mêmes commandes qu'avec Docker, sans `docker compose up -d`. Sans serveur SMTP, l'e-mail de décision d'inscription échoue sans bloquer la décision.

### Variables d'environnement

Elles se lisent dans `.env`, copié depuis [`.env.example`](.env.example) (aucun secret dans le dépôt).

| Variable | Rôle |
|---|---|
| `NODE_ENV`, `PORT` | Mode (`production` active le cookie `Secure`) et port HTTP (3000) |
| `DATABASE_URL` | Base de l'application |
| `TEST_DATABASE_URL` | Base de test, vidée par les tests |
| `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | Expéditeur et serveur SMTP (Mailpit en local : `localhost:1025`, sans identifiants) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Clés des notifications push et contact du serveur (`mailto:` ou `https:`) |
| `SESSION_DURATION_MINUTES` | Inactivité avant expiration de la session (30) |
| `PAGE_SIZE` | Lots par page dans le suivi (50) |
| `TERRITORY_NAME`, `COORDINATOR_EMAIL`, `COORDINATOR_PASSWORD`, `COORDINATOR_ORGANIZATION_NAME`, `COORDINATOR_ADDRESS` | Territoire pilote et premier compte Coordination, créés par `pnpm run install:db` |
| `ISSUER_NAME`, `ISSUER_ADDRESS`, `ISSUER_REGISTRATION` | Émetteur imprimé sur les attestations de don |

**Clés VAPID** : une paire propre à chaque installation. Le serveur refuse de démarrer sans elles.

```sh
pnpm exec web-push generate-vapid-keys
```

Copier la clé publique dans `VAPID_PUBLIC_KEY` et la clé privée dans `VAPID_PRIVATE_KEY`. La clé privée est un secret : elle reste dans `.env`, jamais dans le dépôt.

### Comptes de démonstration

`pnpm run demo` ajoute des données entièrement fictives, datées autour du jour où il est lancé. Il est relançable sans risque : rien n'est ajouté si les comptes existent déjà.

| Profil | E-mail | Mot de passe | Ce qu'on y voit |
|---|---|---|---|
| Commerce | `commerce@example.org` | `demo-panier-91` | « Épicerie des Tilleuls » : deux lots déclarés, un réservé, un collecté |
| Association | `association@example.org` | `demo-panier-91` | « Entraide du Plateau » (ambiant et frais) : lots disponibles, une réservation, une collecte |
| Coordination | `coordination@example.org` | `change-moi` | Compte créé par `pnpm run install:db` (identifiants `COORDINATOR_EMAIL` et `COORDINATOR_PASSWORD` de `.env`, ici ceux de `.env.example`) ; une inscription en attente (« Boulangerie du Lavoir ») |

Ces mots de passe sont publics : ne jamais lancer `pnpm run demo` sur une base de production.

## Tests et qualité

- Chaque règle métier est couverte par un test qui passe par HTTP, comme un utilisateur, sur une vraie base PostgreSQL.
- La réservation est testée avec deux demandes simultanées pour garantir son exclusivité.
- Les e-mails, les notifications push et l'heure sont simulés pendant les tests, pour vérifier l'expiration et les délais sans attendre.
- La fusion vers `main` est bloquée si un test échoue.
- Objectif de charge : 35 lots par heure avec un temps de réponse inférieur à 2 secondes (script Node, voir ci-dessous).
- Accessibilité : objectif RGAA 4.1.2 sur les parcours principaux. Contrastes et messages d'erreur sont testés ; aucun audit complet n'a encore été fait.

### Lancer les tests

La base de `TEST_DATABASE_URL` doit exister (Docker Compose la crée) ; les tests y appliquent les migrations et la vident eux-mêmes. PostgreSQL doit être démarré.

```sh
pnpm test                                                    # toute la suite
node --env-file=.env --test src/features/reserve-batch/reserve-batch.test.js   # un seul fichier
```

### Test de charge de la réservation

Objectif : 35 lots par heure, réponses en moins de 2 secondes, avec un réseau doublé (28 associations). Le script [`scripts/load/reserve.js`](scripts/load/reserve.js) n'a aucune dépendance : il utilise le `fetch` de Node.js.

1. Utiliser une base de développement ou de test, jamais des données réelles : le test crée un commerce, 28 associations et des lots fictifs.
2. Démarrer l'application (`pnpm start`).
3. Lancer le test (il lit `COORDINATOR_EMAIL` et `COORDINATOR_PASSWORD` dans `.env`) :

```sh
pnpm run load
```

Le test inscrit ses comptes et les fait valider par la Coordination, puis pendant 10 minutes un commerce déclare 35 lots par heure et les 28 associations consultent « Lots disponibles » toutes les 30 secondes pour réserver le premier lot de la liste. Réglages facultatifs, par variables d'environnement : `BASE_URL`, `BATCHES_PER_HOUR`, `ASSOCIATIONS`, `DURATION_MINUTES`, `POLL_SECONDS`.

Le test réussit (code de sortie 0) si le 95e centile des temps de réponse reste sous 2 s pour la déclaration, la liste et la réservation, sans réponse inattendue, et si aucun lot n'a été réservé deux fois (un lot, une seule réservation).

**Résultat** (7 décembre 2026, poste de développement, PostgreSQL local, réglages par défaut : 35 lots par heure, 28 associations, 10 minutes) : 6 lots déclarés et 6 lots réservés, aucun deux fois, sur 30 tentatives de réservation (les 24 autres ont reçu « Lot déjà réservé »). Le 95e centile est de 49 ms pour la déclaration, 26 ms pour la liste (574 requêtes) et 40 ms pour la réservation, contre 2 000 ms autorisées. Le volume reste faible : 35 lots par heure ne sollicitent presque pas le serveur.

## Sécurité et données personnelles

- Requêtes SQL paramétrées, mots de passe hachés (scrypt), protection CSRF.
- Notifications chiffrées de bout en bout pour l'appareil : les services de push des navigateurs les transmettent sans pouvoir les lire. Le serveur n'envoie qu'aux services de push connus.
- Contrôle d'accès par profil sur chaque route ; chaque compte ne voit que ses propres données.
- Sessions expirées après 30 minutes d'inactivité ; connexion bloquée temporairement après 5 échecs.
- Minimisation RGPD : les bénévoles n'ont pas de compte, seul leur prénom est saisi.
- Les demandes d'accès et de suppression sont traitées manuellement par la Coordination (voir [Droit d'accès](#droit-daccès) et [Droit à l'effacement](#droit-à-leffacement--anonymisation)).
- Aucun secret ni aucune donnée réelle dans ce dépôt.

### Droit d'accès

La Coordination répond à une demande d'accès avec ces requêtes, dans `psql "$DATABASE_URL"`. L'adresse s'écrit en minuscules.

```sql
\set email 'adresse-du-compte@example.org'

-- Compte (sans le mot de passe haché)
SELECT id, territory_id, role, status, email, organization_name, address, cold_capacity, created_at,
       decided_by, decided_at, refusal_reason
FROM account WHERE email = :'email';

-- Lots déclarés (Commerce)
SELECT batch.* FROM batch JOIN account ON account.id = batch.store_id
WHERE account.email = :'email' ORDER BY batch.created_at;

-- Réservations, avec les prénoms des bénévoles (Association)
SELECT reservation.* FROM reservation JOIN account ON account.id = reservation.association_id
WHERE account.email = :'email' ORDER BY reservation.reserved_at;

-- Attestations de don, avec le nom et l'adresse figés à l'émission (Commerce)
SELECT donation_certificate.* FROM donation_certificate JOIN account ON account.id = donation_certificate.store_id
WHERE account.email = :'email' ORDER BY donation_certificate.issued_at;

-- Appareils abonnés aux notifications
SELECT push_subscription.endpoint, push_subscription.created_at
FROM push_subscription JOIN account ON account.id = push_subscription.account_id
WHERE account.email = :'email';
```

### Droit à l'effacement : anonymisation

Le compte n'est pas supprimé, car ses lots, réservations et attestations de don doivent rester rattachés pour les indicateurs et les attestations déjà émises. Il est anonymisé, en une transaction :

- e-mail remplacé par `anonyme-<id>@invalide`, nom par « Compte anonymisé », adresse par « Adresse supprimée » ;
- mot de passe haché effacé et statut `ANONYMIZED` : le compte ne peut plus se connecter, et une session déjà ouverte perd aussitôt l'accès ;
- appareils abonnés aux notifications supprimés.

Les attestations de don déjà émises gardent le nom et l'adresse du commerce : ce sont des justificatifs du don, elles ne changent jamais après leur émission.

```sh
psql "$DATABASE_URL" -c "SELECT id FROM account WHERE email = 'adresse-du-compte@example.org'"
pnpm run anonymize <id>
```

Le script se trouve dans [`scripts/anonymize.js`](scripts/anonymize.js). Les prénoms des bénévoles saisis lors des réservations d'une Association sont conservés avec les réservations.

## Corriger une décision d'inscription

Une décision sur une inscription est définitive dans l'application : si deux personnes de la Coordination traitent la même inscription, la seconde reçoit « Inscription introuvable ou déjà traitée » et le demandeur ne reçoit qu'un e-mail.

Pour corriger une erreur (par exemple un refus donné au mauvais compte), remettre le compte en attente, puis le décider de nouveau depuis la page « Inscriptions en attente » : la nouvelle décision est tracée et l'e-mail part normalement.

```sql
UPDATE account
SET status = 'PENDING', decided_by = NULL, decided_at = NULL, refusal_reason = NULL
WHERE email = 'adresse-du-compte@example.org' AND status IN ('ACTIVE', 'REFUSED');
```

À lancer avec `psql "$DATABASE_URL"`. L'adresse s'écrit en minuscules.

## Contribuer

- Une branche courte par ticket, nommée `<numéro du ticket>-<fonctionnalité>` (exemple : `7-reserve-batch`).
- Messages de commit au format [Conventional Commits](https://www.conventionalcommits.org/), en anglais.
- Fusion vers `main` uniquement par pull request, tests verts.

Le détail du processus est décrit dans [`docs/claude/workflow.md`](docs/claude/workflow.md).

## Documentation

| Document | Contenu |
|---|---|
| [`GLOSSARY.md`](GLOSSARY.md) | Vocabulaire métier et identifiants utilisés dans le code |
| [`docs/claude/business-rules.md`](docs/claude/business-rules.md) | Règles métier et cycle de vie d'un lot |
| [`docs/claude/data-model.md`](docs/claude/data-model.md) | Modèle de données |
| [`docs/claude/architecture.md`](docs/claude/architecture.md) | Stack et organisation du code |
| [`docs/claude/security.md`](docs/claude/security.md) | Sécurité et RGPD |
| [`docs/claude/testing-quality.md`](docs/claude/testing-quality.md) | Stratégie de test et définition de « terminé » |
| [`docs/claude/accessibility-mobile.md`](docs/claude/accessibility-mobile.md) | Accessibilité, mobile et performance |
| [`docs/adr/`](docs/adr/) | Décisions d'architecture |
| [`CLAUDE.md`](CLAUDE.md) | Consignes pour l'assistant de code |
