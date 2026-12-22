# Design tokens Tailwind et composants CSS plutôt que composants JS

Le style tient en deux couches, sans dépendance ni moteur de gabarits :

- **Tokens** : les couleurs sont nommées par rôle (`primary`, `ink`, `muted`, `line`, `danger`…) dans `tailwind.config.js`. Les pages n'utilisent jamais de couleur brute (`green-800`, `red-700`…). Les contrastes RGAA de chaque paire texte/fond sont vérifiés par `src/shared/design-tokens.test.js`.
- **Composants CSS** : `.btn`, `.field`, `.label`, `.notice`, `.card`, `.data-table`, `.link`… sont définis une fois, avec `@apply`, dans `src/styles/` (un fichier par famille, importés par `src/styles.css`). Les pages HTML les emploient comme des classes.

Le ticket #27 proposait plutôt des composants en fonctions JS (`button()`, `textField()`…). Ils sont écartés pour le MVP : le balisage des formulaires et des messages varie d'une page à l'autre (ids, `aria-describedby`, `role="alert"` ou `role="status"`, contenu HTML), et une fonction devrait porter presque autant de paramètres que le HTML qu'elle remplace. Une classe CSS unifie l'apparence sans cacher le HTML, qui reste lisible et explicable ligne à ligne pour l'accessibilité.

Tailwind reste en **v3.4** : la v4 exige Safari 16.4 et exclut les iPhone bloqués sous iOS 15 (voir [accessibility-mobile.md](../claude/accessibility-mobile.md#ancien-smartphone)).

Revenir en arrière veut dire réécrire les classes de toutes les pages ; ajouter plus tard des fonctions JS pour un motif très répété reste possible sans toucher aux tokens.
