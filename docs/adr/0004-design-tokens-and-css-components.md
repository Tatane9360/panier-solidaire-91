# Design tokens Tailwind et composants CSS plutôt que composants JS

Le style tient en deux couches, sans dépendance ni moteur de gabarits :

- **Tokens** : les couleurs sont nommées par rôle (`primary`, `ink`, `muted`, `line`, `danger`…) dans `tailwind.config.js`. Les pages n'utilisent jamais de couleur brute (`green-800`, `red-700`…). Les contrastes RGAA de chaque paire texte/fond sont vérifiés par `src/shared/design-tokens.test.js`.
- **Composants CSS** : `.btn`, `.field`, `.label`, `.notice`, `.card`, `.data-table`, `.link`… sont définis une fois, avec `@apply`, dans `src/styles/` (un fichier par famille, importés par `src/styles.css`). Les pages HTML les emploient comme des classes.

Le ticket #27 proposait plutôt des composants en fonctions JS (`button()`, `textField()`…). Ils sont écartés pour le MVP : le balisage des formulaires et des messages varie d'une page à l'autre (ids, `aria-describedby`, `role="alert"` ou `role="status"`, contenu HTML), et une fonction devrait porter presque autant de paramètres que le HTML qu'elle remplace. Une classe CSS unifie l'apparence sans cacher le HTML, qui reste lisible et explicable ligne à ligne pour l'accessibilité.

Tailwind reste en **v3.4** : la v4 exige Safari 16.4 et exclut les iPhone bloqués sous iOS 15 (voir [accessibility-mobile.md](../claude/accessibility-mobile.md#ancien-smartphone)).

Revenir en arrière veut dire réécrire les classes de toutes les pages ; ajouter plus tard des fonctions JS pour un motif très répété reste possible sans toucher aux tokens.

## Refonte visuelle du 22/12/2026 (#50)

Le principe ne change pas ; les tokens et les composants portent une nouvelle identité, validée sur maquette :

- **Tokens ajoutés** : `highlight` (mise en avant, jaune), `cold` (en-tête d'un lot selon son niveau de froid), polices `sans` (Figtree) et `title` (Bricolage Grotesque), arrondis `card` et `field`, ombre `card`.
- **Fonctions JS pour les motifs très répétés**, comme prévu ci-dessus : `batchHead` et `detail` (`src/shared/batch-card.js`), partagées par `declare-batch` et `reserve-batch`.
- **Polices, photos et icônes servies par l'application**, sans dépendance ni appel à un service tiers (aucune adresse IP transmise à Google Fonts) ; licences et sources dans `public/fonts/` et `public/images/CREDITS.txt`.
- **Animations en CSS seulement** (`src/styles/motion.css`), sous `prefers-reduced-motion: no-preference`.
