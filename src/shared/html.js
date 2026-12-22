import { colors } from '../../tailwind.config.js';
import { ICONS } from './icons.js';

// Toute donnée affichée passe par escapeHtml.
export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const STATUS_LABELS = {
  DECLARED: 'Déclaré',
  RESERVED: 'Réservé',
  COLLECTED: 'Collecté',
  CANCELLED: 'Annulé',
  EXPIRED: 'Expiré',
};

export const COLD_LABELS = { AMBIENT: 'Ambiant', CHILLED: 'Frais', FROZEN: 'Surgelé' };

// "2026-11-03T14:00" → "03/11/2026 14:00" ; "2026-11-05" → "05/11/2026".
export function formatLocal(value) {
  const [date, time] = value.split('T');
  const day = date.split('-').reverse().join('/');
  return time ? `${day} ${time}` : day;
}

export const formatDecimal = (value) => String(value).replace('.', ',');

export function csrfField(session) {
  return `<input type="hidden" name="_csrf" value="${escapeHtml(session.csrfToken)}">`;
}

// Page d'erreur (401, 403) : un titre et un message, avec un lien vers la connexion.
export function errorPage(message) {
  return page({
    title: message,
    content: `
    <p><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

export const BRAND = `<p class="brand"><span class="brand__mark">${ICONS.basket}</span>Panier Solidaire 91</p>`;

// Document HTML complet. `title` est du texte, `body` du HTML déjà échappé.
export function htmlDocument({ title, body }) {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} – Panier Solidaire 91</title>
  <link rel="stylesheet" href="/app.css">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="theme-color" content="${colors.primary.hover}">
  <script src="/register-sw.js" defer></script>
</head>
<body>
  <a href="#contenu" class="skip-link">Aller au contenu</a>
${body}
</body>
</html>`;
}

// Gabarit commun. `title` et `heading` sont du texte, `content` du HTML déjà échappé.
// `heading` : titre affiché, s'il diffère du titre de l'onglet.
// `overlap` : le premier bloc remonte sur le bandeau. `photo` : image de fond du bandeau.
// `wide` élargit la page sur ordinateur, pour les tableaux et les cartes en plusieurs colonnes.
export function page({ title, heading = title, content, overlap = false, photo = '', wide = false }) {
  const width = wide ? 'max-w-6xl 2xl:max-w-7xl' : 'max-w-2xl';
  const background = photo
    ? `<img src="${photo}" alt="" width="900" height="675" class="page-head__photo"><div class="page-head__veil"></div>`
    : '';
  return htmlDocument({
    title,
    body: `
  <header class="site-header">
    <div class="mx-auto ${width} px-5">${BRAND}</div>
  </header>
  <main id="contenu">
    <div class="page-head${overlap ? ' page-head--overlap' : ''}">
      ${background}
      <div class="relative mx-auto ${width} px-5"><h1 class="page-title">${escapeHtml(heading)}</h1></div>
    </div>
    <div class="page-body ${width}">
${content}
    </div>
  </main>
  <footer class="page-foot">
    <img src="/images/tomatoes.webp" alt="" width="900" height="675" loading="lazy" class="page-foot__photo">
    <div class="page-foot__veil"></div>
    <p class="relative mx-auto w-full ${width} px-5">Les invendus d’aujourd’hui<br>font les repas de demain.</p>
  </footer>`,
  });
}
