import { colors } from '../../tailwind.config.js';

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
    <h1 class="page-title mb-6">${escapeHtml(message)}</h1>
    <p><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

// Gabarit commun. `title` est du texte, `content` du HTML déjà échappé.
// `wide` élargit la colonne, pour les tableaux de la Coordination sur ordinateur.
export function page({ title, content, wide = false }) {
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} – Panier Solidaire 91</title>
  <link rel="stylesheet" href="/app.css">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <meta name="theme-color" content="${colors.primary.DEFAULT}">
  <script src="/register-sw.js" defer></script>
</head>
<body>
  <a href="#contenu" class="skip-link">Aller au contenu</a>
  <header class="site-header">
    <p class="site-header__name ${wide ? 'max-w-6xl' : 'max-w-2xl'}">Panier Solidaire 91</p>
  </header>
  <main id="contenu" class="mx-auto ${wide ? 'max-w-6xl' : 'max-w-2xl'} px-4 py-6">
${content}
  </main>
</body>
</html>`;
}
