import { page, escapeHtml, csrfField } from '../../shared/html.js';

export function loginPage({ session, error = '', email = '' }) {
  const errorBlock = error
    ? `<p id="erreur-connexion" role="alert" class="notice notice-error mb-4">${escapeHtml(error)}</p>`
    : '';
  const describedBy = error ? ' aria-describedby="erreur-connexion"' : '';
  return page({
    title: 'Connexion',
    content: `
    <h1 class="page-title mb-6">Connexion</h1>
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
      <button type="submit" class="btn btn-primary">Se connecter</button>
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
      aria-labelledby="notifications-titre" class="notice notice-info mb-6 p-4">
      <h2 id="notifications-titre" class="section-title mb-2">Notifications</h2>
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

export function homePage({ session, vapidPublicKey }) {
  return page({
    title: 'Accueil',
    content: `
    <h1 class="page-title mb-6">Accueil</h1>
    <p class="mb-6">Connecté en tant que ${escapeHtml(session.account.organization_name)}.</p>
    ${session.account.role === 'COORDINATOR' ? '' : notificationsBox(session.account.role, vapidPublicKey)}
    ${session.account.role === 'COORDINATOR' ? `
    <p class="mb-2"><a href="/monitoring/batches" class="link">Suivi des lots</a></p>
    <p class="mb-2"><a href="/certificates/new" class="link">Produire une attestation de don</a></p>
    <p class="mb-2"><a href="/monitoring/indicators" class="link">Indicateurs trimestriels</a></p>
    <p class="mb-6"><a href="/registrations" class="link">Inscriptions en attente</a></p>` : ''}
    ${session.account.role === 'STORE' ? `
    <p class="mb-4"><a href="/batches/new" class="btn btn-primary w-full">Déclarer un lot</a></p>
    <p class="mb-2"><a href="/batches" class="link">Mes lots</a></p>
    <p class="mb-6"><a href="/certificates" class="link">Mes attestations de don</a></p>` : ''}
    ${session.account.role === 'ASSOCIATION' ? `
    <p class="mb-4"><a href="/available-batches" class="btn btn-primary w-full">Lots disponibles</a></p>
    <p class="mb-2"><a href="/reservations" class="link">Mes réservations</a></p>
    <p class="mb-6"><a href="/cold-capacity" class="link">Capacité de froid</a></p>` : ''}
    <form method="post" action="/logout">
      ${csrfField(session)}
      <button type="submit" class="btn btn-secondary">Se déconnecter</button>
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
  return page({
    title: 'Inscription',
    content: `
    <h1 class="page-title mb-6">Inscription</h1>
    ${errorBlock}
    <form method="post" action="/register" class="space-y-4">
      ${csrfField(session)}
      <div>
        <label for="organization_name" class="label">Nom de la structure</label>
        <input id="organization_name" name="organization_name" type="text" autocomplete="organization" required value="${value('organization_name')}"${describedBy}
          class="field mt-1 w-full">
      </div>
      <fieldset>
        <legend class="font-semibold">Type de structure</legend>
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
      <button type="submit" class="btn btn-primary">S’inscrire</button>
    </form>
    <p class="mt-6"><a href="/login" class="link">Déjà inscrit ? Se connecter</a></p>`,
  });
}

export function registeredPage() {
  return page({
    title: 'Inscription enregistrée',
    content: `
    <h1 class="page-title mb-6">Inscription enregistrée</h1>
    <p>Votre inscription est en attente de validation par la Coordination. Vous recevrez un e-mail dès qu’elle aura été examinée.</p>`,
  });
}

export function registrationsPage({ session, accounts }) {
  const items = accounts
    .map((account) => `
      <li class="card">
        <h2 class="section-title">${escapeHtml(account.organization_name)}</h2>
        <dl class="mb-4">
          <dt class="font-semibold">Type</dt><dd>${ROLE_LABELS[account.role]}</dd>
          <dt class="font-semibold">Adresse</dt><dd>${escapeHtml(account.address)}</dd>
          <dt class="font-semibold">Adresse e-mail</dt><dd>${escapeHtml(account.email)}</dd>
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
    content: `
    <h1 class="page-title mb-6">Inscriptions en attente</h1>
    ${accounts.length === 0 ? '<p>Aucune inscription en attente.</p>' : `<ul class="space-y-4">${items}</ul>`}
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

export function alreadyLoggedInPage({ session }) {
  return page({
    title: 'Inscription',
    content: `
    <h1 class="page-title mb-6">Inscription</h1>
    <p class="mb-6">Vous êtes connecté en tant que ${escapeHtml(session.account.organization_name)}. Pour inscrire une autre structure, déconnectez-vous d’abord.</p>
    <form method="post" action="/logout" class="mb-6">
      ${csrfField(session)}
      <button type="submit" class="btn btn-secondary">Se déconnecter</button>
    </form>
    <p><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}
