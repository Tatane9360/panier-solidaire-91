import { page, htmlDocument, BRAND, escapeHtml, csrfField } from '../../shared/html.js';
import { ICONS } from '../../shared/icons.js';

// Connexion et inscription : photo en haut sur téléphone, à gauche sur ordinateur.
function photoPage({ title, photo, content }) {
  return htmlDocument({
    title,
    body: `
  <div class="photo-page">
    <img src="${photo}" alt="" width="900" height="600" class="photo-page__photo">
    <main id="contenu" class="photo-page__sheet rise">
    ${BRAND}
    <h1 class="page-title mb-6 mt-5">${title}</h1>
    ${content}
    </main>
  </div>`,
  });
}

export function loginPage({ session, error = '', email = '' }) {
  const errorBlock = error
    ? `<p id="erreur-connexion" role="alert" class="notice notice-error mb-4">${escapeHtml(error)}</p>`
    : '';
  const describedBy = error ? ' aria-describedby="erreur-connexion"' : '';
  return photoPage({
    title: 'Connexion',
    photo: '/images/basket.webp',
    content: `
    <p class="-mt-4 mb-6 text-muted">Les invendus d’aujourd’hui font les repas de demain.</p>
    ${errorBlock}
    <form method="post" action="/login" class="space-y-4">
      ${csrfField(session)}
      <div>
        <label for="email" class="label">Adresse e-mail</label>
        <input id="email" name="email" type="email" autocomplete="email" required value="${escapeHtml(email)}"${describedBy}
          class="field mt-1 w-full">
      </div>
      <div>
        <label for="password" class="label">Mot de passe</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required${describedBy}
          class="field mt-1 w-full">
      </div>
      <button type="submit" class="btn btn-primary w-full">Se connecter</button>
    </form>
    <p class="mt-6"><a href="/register" class="link">Pas encore de compte ? S’inscrire</a></p>`,
  });
}

// Encadré des notifications push. Le serveur l'envoie masqué : public/notifications.js
// l'affiche selon ce que permet l'appareil (abonné, à abonner, à installer d'abord sur iPhone, refusé).
const NOTIFICATIONS_PURPOSE = {
  STORE: 'pour savoir dès qu’un de vos lots est collecté',
  ASSOCIATION: 'pour être prévenu dès qu’un nouveau lot compatible avec votre capacité de froid est disponible',
};

function notificationsBox(role, vapidPublicKey) {
  return `
    <section id="notifications" data-vapid-public-key="${escapeHtml(vapidPublicKey)}" hidden
      aria-labelledby="notifications-titre" class="notifications rise">
      <h2 id="notifications-titre" class="section-title mb-2 flex items-center gap-2"><span class="notifications__icon">${ICONS.bell}</span>Notifications</h2>
      <div data-state="off" hidden>
        <p class="mb-3">Activez les notifications sur cet appareil ${NOTIFICATIONS_PURPOSE[role]}.</p>
        <button type="button" data-action="subscribe" class="btn btn-secondary w-full">Activer les notifications</button>
      </div>
      <div data-state="on" hidden>
        <p class="mb-3">Les notifications sont activées sur cet appareil.</p>
        <button type="button" data-action="unsubscribe" class="btn btn-secondary w-full">Désactiver les notifications sur cet appareil</button>
      </div>
      <p data-state="install" hidden>Sur iPhone et iPad (iOS 16.4 ou plus récent), ajoutez d’abord l’application à l’écran d’accueil :
        bouton Partager de Safari, puis « Sur l’écran d’accueil ». Ouvrez-la ensuite depuis l’écran d’accueil pour activer les notifications.</p>
      <p data-state="denied" hidden>Les notifications sont bloquées pour ce site. Pour les recevoir, autorisez-les dans les réglages de votre navigateur.</p>
      <p data-state="error" hidden>L’activation des notifications a échoué. Réessayez plus tard.</p>
      <p role="status" data-status class="mt-2"></p>
    </section>
    <script src="/notifications.js" defer></script>`;
}

// Grande carte photo : l'action principale du Commerce ou de l'Association.
function heroCard({ href, photo, title, label, icon = '' }) {
  return `
    <a href="${href}" class="hero-card rise">
      <img src="${photo}" alt="" width="900" height="600" class="hero-card__photo">
      <span class="block p-5">
        <span class="hero-card__title">${title}</span>
        <span class="btn btn-highlight w-full">${icon}${label}</span>
      </span>
    </a>`;
}

function photoTile({ href, photo, label }) {
  return `<a href="${href}" class="tile rise"><img src="${photo}" alt="" width="900" height="600" class="tile__photo"><span class="tile__label">${label}</span></a>`;
}

function iconTile({ href, icon, label, highlight = false }) {
  return `<a href="${href}" class="tile rise${highlight ? ' tile-highlight' : ''}">${icon}<span class="tile__label">${label}</span></a>`;
}

const HOME_BLOCKS = {
  STORE: `
    ${heroCard({ href: '/batches/new', photo: '/images/pastries.webp', title: 'Des invendus aujourd’hui&nbsp;?', label: 'Déclarer un lot', icon: ICONS.plusCircle })}
    <div class="tiles">
      ${photoTile({ href: '/batches', photo: '/images/apples.webp', label: 'Mes lots' })}
      ${iconTile({ href: '/certificates', icon: ICONS.certificate, label: 'Mes attestations de don', highlight: true })}
    </div>`,
  ASSOCIATION: `
    ${heroCard({ href: '/available-batches', photo: '/images/basket.webp', title: 'Des denrées à collecter&nbsp;?', label: 'Lots disponibles' })}
    <div class="tiles">
      ${photoTile({ href: '/reservations', photo: '/images/apples.webp', label: 'Mes réservations' })}
      ${iconTile({ href: '/cold-capacity', icon: ICONS.chilled, label: 'Capacité de froid', highlight: true })}
    </div>`,
  COORDINATOR: `
    <div class="tiles tiles--row">
      ${iconTile({ href: '/monitoring/batches', icon: ICONS.list, label: 'Suivi des lots', highlight: true })}
      ${iconTile({ href: '/certificates/new', icon: ICONS.certificate, label: 'Produire une attestation de don' })}
      ${iconTile({ href: '/monitoring/indicators', icon: ICONS.chart, label: 'Indicateurs trimestriels' })}
      ${iconTile({ href: '/registrations', icon: ICONS.userPlus, label: 'Inscriptions en attente' })}
    </div>`,
};

export function homePage({ session, vapidPublicKey }) {
  const { role, organization_name: name } = session.account;
  return page({
    title: 'Accueil',
    heading: `Bonjour, ${name}`,
    overlap: true,
    wide: true,
    content: `
    <div class="home">
    ${HOME_BLOCKS[role]}
    ${role === 'COORDINATOR' ? '' : notificationsBox(role, vapidPublicKey)}
    </div>
    <form method="post" action="/logout" class="mt-8">
      ${csrfField(session)}
      <button type="submit" class="btn btn-secondary">${ICONS.signOut}Se déconnecter</button>
    </form>`,
  });
}

const ROLE_LABELS = { STORE: 'Commerce', ASSOCIATION: 'Association' };

export function registerPage({ session, error = '', values = {} }) {
  const errorBlock = error
    ? `<p id="erreur-inscription" role="alert" class="notice notice-error mb-4">${escapeHtml(error)}</p>`
    : '';
  const describedBy = error ? ' aria-describedby="erreur-inscription"' : '';
  const value = (name) => escapeHtml(values[name] ?? '');
  const roleOptions = Object.entries(ROLE_LABELS)
    .map(([role, label]) => {
      const checked = values.role === role ? ' checked' : '';
      return `
        <div>
          <input id="role-${role}" name="role" type="radio" value="${role}" required${checked}${describedBy}>
          <label for="role-${role}">${label}</label>
        </div>`;
    })
    .join('');
  return photoPage({
    title: 'Inscription',
    photo: '/images/apples.webp',
    content: `
    ${errorBlock}
    <form method="post" action="/register" class="space-y-4">
      ${csrfField(session)}
      <div>
        <label for="organization_name" class="label">Nom de la structure</label>
        <input id="organization_name" name="organization_name" type="text" autocomplete="organization" required value="${value('organization_name')}"${describedBy}
          class="field mt-1 w-full">
      </div>
      <fieldset>
        <legend class="label">Type de structure</legend>
        ${roleOptions}
      </fieldset>
      <div>
        <label for="address" class="label">Adresse</label>
        <input id="address" name="address" type="text" autocomplete="street-address" required value="${value('address')}"${describedBy}
          class="field mt-1 w-full">
      </div>
      <div>
        <label for="email" class="label">Adresse e-mail</label>
        <input id="email" name="email" type="email" autocomplete="email" required value="${value('email')}"${describedBy}
          class="field mt-1 w-full">
      </div>
      <div>
        <label for="password" class="label">Mot de passe</label>
        <input id="password" name="password" type="password" autocomplete="new-password" required${describedBy}
          class="field mt-1 w-full">
      </div>
      <button type="submit" class="btn btn-primary w-full">S’inscrire</button>
    </form>
    <p class="mt-6"><a href="/login" class="link">Déjà inscrit ? Se connecter</a></p>`,
  });
}

export function registeredPage() {
  return page({
    title: 'Inscription enregistrée',
    content: `
    <p>Votre inscription est en attente de validation par la Coordination. Vous recevrez un e-mail dès qu’elle aura été examinée.</p>`,
  });
}

export function registrationsPage({ session, accounts }) {
  const items = accounts
    .map((account) => `
      <li class="card">
        <h2 class="section-title">${escapeHtml(account.organization_name)}</h2>
        <dl class="details mb-4 mt-2">
          <div class="col-span-2"><dt>Type</dt><dd>${ROLE_LABELS[account.role]}</dd></div>
          <div class="col-span-2"><dt>Adresse</dt><dd>${escapeHtml(account.address)}</dd></div>
          <div class="col-span-2"><dt>Adresse e-mail</dt><dd class="break-words">${escapeHtml(account.email)}</dd></div>
        </dl>
        <form method="post" action="/registrations/${account.id}/approve" class="mb-4">
          ${csrfField(session)}
          <button type="submit" class="btn btn-primary">Valider l’inscription</button>
        </form>
        <form method="post" action="/registrations/${account.id}/refuse" class="space-y-2">
          ${csrfField(session)}
          <label for="refusal_reason-${account.id}" class="label">Motif du refus (facultatif)</label>
          <textarea id="refusal_reason-${account.id}" name="refusal_reason" rows="2"
            class="field w-full"></textarea>
          <button type="submit" class="btn btn-danger">Refuser l’inscription</button>
        </form>
      </li>`)
    .join('');
  return page({
    title: 'Inscriptions en attente',
    wide: true,
    content: `
    ${accounts.length === 0 ? '<p class="card">Aucune inscription en attente.</p>' : `<ul class="card-grid">${items}</ul>`}
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

export function alreadyLoggedInPage({ session }) {
  return page({
    title: 'Inscription',
    content: `
    <p class="mb-6">Vous êtes connecté en tant que ${escapeHtml(session.account.organization_name)}. Pour inscrire une autre structure, déconnectez-vous d’abord.</p>
    <form method="post" action="/logout" class="mb-6">
      ${csrfField(session)}
      <button type="submit" class="btn btn-secondary">Se déconnecter</button>
    </form>
    <p><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}
