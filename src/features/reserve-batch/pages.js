import { page, escapeHtml, csrfField, COLD_LABELS, formatLocal, formatDecimal } from '../../shared/html.js';
import { batchHead, detail } from '../../shared/batch-card.js';
import { ICONS } from '../../shared/icons.js';

const NAME_ERROR = 'Indiquez le prénom du bénévole qui retirera le lot.';

// Formulaire de réservation d'un lot : le prénom du bénévole est obligatoire.
// Prénom manquant : l'erreur est affichée sous le champ et reliée à lui.
function reserveForm(session, batch, nameError) {
  const id = `reserved_by_name-${batch.id}`;
  const error = nameError === batch.id
    ? `<p id="erreur-${id}" class="error-text">${NAME_ERROR}</p>`
    : '';
  const invalid = error ? ` aria-invalid="true" aria-describedby="erreur-${id}"` : '';
  return `
        <form method="post" action="/batches/${batch.id}/reserve" class="mt-5 space-y-2 border-t border-line-subtle pt-5">
          ${csrfField(session)}
          <label for="${id}" class="label">Prénom du bénévole qui retirera le lot</label>
          <input id="${id}" name="reserved_by_name" type="text" required${invalid} class="field w-full">
          ${error}
          <button type="submit" class="btn btn-primary w-full">Réserver ce lot</button>
        </form>`;
}

export function availableBatchesPage({ session, batches, coldCapacity, filtered, reserved = false, nameError = null }) {
  const items = batches
    .map((batch) => {
      // Filtre désactivé : le texte signale le lot que l'association ne peut pas réserver,
      // et aucun formulaire n'est proposé.
      const compatible = coldCapacity.includes(batch.cold_requirement);
      return `
      <li class="card rise">
        ${batchHead(batch)}
        <dl class="details">
          ${detail('Quantité', `${escapeHtml(batch.quantity)} ${escapeHtml(batch.quantity_unit)}`)}
          ${detail('Poids', `${escapeHtml(formatDecimal(batch.weight_kg))} kg`)}
          ${detail('Date limite', `${escapeHtml(batch.date_type)} ${escapeHtml(formatLocal(batch.expiry_date))}`, ICONS.calendar)}
          ${detail('Créneau de retrait', `du ${escapeHtml(formatLocal(batch.pickup_start))} au ${escapeHtml(formatLocal(batch.pickup_end))}`, ICONS.clock)}
          ${detail('Commerce', `${escapeHtml(batch.organization_name)}<br>${escapeHtml(batch.address)}`, ICONS.mapPin)}
        </dl>
        ${compatible ? reserveForm(session, batch, nameError) : '<p class="mt-5 font-semibold text-danger">Incompatible avec votre capacité de froid</p>'}
      </li>`;
    })
    .join('');
  let notice = '';
  if (reserved) {
    notice = '<p role="status" class="notice notice-success mb-4">Lot réservé. Le commerce verra le prénom du bénévole.</p>';
  }
  // Résumé annoncé, avec un lien vers le champ en erreur.
  if (nameError) {
    notice = `<p role="alert" class="notice notice-error mb-4">
      <a href="#reserved_by_name-${nameError}" class="link">${NAME_ERROR}</a></p>`;
  }
  const filter = `
    <nav aria-label="Filtrer les lots" class="batch-filter mb-4">
      <a href="/available-batches"${filtered ? ' aria-current="true"' : ''}>Compatibles</a>
      <a href="/available-batches?all=1"${filtered ? '' : ' aria-current="true"'}>Tous les lots</a>
    </nav>`;
  const filterNotice = filtered
    ? 'Seuls les lots compatibles avec votre <a href="/cold-capacity" class="link">capacité de froid</a> sont affichés.'
    : 'Tous les lots sont affichés, même ceux que votre <a href="/cold-capacity" class="link">capacité de froid</a> ne permet pas de réserver.';
  return page({
    title: nameError ? 'Erreur – Lots disponibles' : 'Lots disponibles',
    heading: 'Lots disponibles',
    overlap: true,
    photo: '/images/tomatoes.webp',
    wide: true,
    content: `
    ${filter}
    ${notice}
    <p class="mb-4">${filterNotice}</p>
    ${batches.length === 0 ? '<p class="card">Aucun lot disponible pour l’instant.</p>' : `<ul class="card-grid">${items}</ul>`}
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

export function coldCapacityPage({ session, coldCapacity, saved = false, error = '' }) {
  const boxes = Object.entries(COLD_LABELS)
    .map(([level, label]) => {
      const checked = coldCapacity.includes(level) ? ' checked' : '';
      return `
        <div class="py-1">
          <input id="cold_capacity-${level}" name="cold_capacity" type="checkbox" value="${level}"${checked}>
          <label for="cold_capacity-${level}">${label}</label>
        </div>`;
    })
    .join('');
  const notice = saved
    ? '<p role="status" class="notice notice-success mb-4">Capacité de froid enregistrée.</p>'
    : '';
  const alert = error
    ? `<p id="erreur-cold_capacity" role="alert" class="notice notice-error mb-4">${escapeHtml(error)}</p>`
    : '';
  return page({
    title: error ? 'Erreur – Capacité de froid' : 'Capacité de froid',
    heading: 'Capacité de froid',
    content: `
    ${notice}${alert}
    <form method="post" action="/cold-capacity" class="space-y-4">
      ${csrfField(session)}
      <fieldset${error ? ' aria-describedby="erreur-cold_capacity"' : ''}>
        <legend class="label">Niveaux de température que votre association sait respecter</legend>
        ${boxes}
      </fieldset>
      <p>La modification s’applique à vos prochaines réservations.</p>
      <button type="submit" class="btn btn-primary w-full">Enregistrer</button>
    </form>
    <p class="mt-6"><a href="/available-batches" class="link">Voir les lots disponibles</a></p>
    <p class="mt-2"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

const COLLECTED_NAME_ERROR = 'Indiquez le prénom du bénévole qui a retiré le lot.';

// Formulaire de confirmation de la collecte, prénom prérempli avec celui de la réservation.
// Prénom manquant : l'erreur est affichée sous le champ et reliée à lui.
function confirmPickupForm(session, batch, nameError) {
  const id = `collected_by_name-${batch.id}`;
  const error = nameError === batch.id
    ? `<p id="erreur-${id}" class="error-text">${COLLECTED_NAME_ERROR}</p>`
    : '';
  const invalid = error ? ` aria-invalid="true" aria-describedby="erreur-${id}"` : '';
  return `
        <form method="post" action="/batches/${batch.id}/confirm-pickup" class="mt-5 space-y-2 border-t border-line-subtle pt-5">
          ${csrfField(session)}
          <label for="${id}" class="label">Prénom du bénévole qui a retiré le lot</label>
          <input id="${id}" name="collected_by_name" type="text" required value="${escapeHtml(batch.reserved_by_name)}"${invalid} class="field w-full">
          ${error}
          <button type="submit" class="btn btn-primary w-full">Confirmer la collecte<span class="sr-only"> : ${escapeHtml(batch.nature)}</span></button>
        </form>`;
}

export function reservationsPage({ session, batches, cancelled = false, collected = false, nameError = null }) {
  const items = batches
    .map((batch) => `
      <li class="card rise">
        ${batchHead(batch)}
        <dl class="details">
          ${detail('Quantité', `${escapeHtml(batch.quantity)} ${escapeHtml(batch.quantity_unit)}`)}
          ${detail('Poids', `${escapeHtml(formatDecimal(batch.weight_kg))} kg`)}
          ${detail('Créneau de retrait', `du ${escapeHtml(formatLocal(batch.pickup_start))} au ${escapeHtml(formatLocal(batch.pickup_end))}`, ICONS.clock)}
          ${detail('Commerce', `${escapeHtml(batch.organization_name)}<br>${escapeHtml(batch.address)}`, ICONS.mapPin)}
          ${detail('Bénévole', escapeHtml(batch.reserved_by_name), ICONS.user)}
        </dl>
        ${batch.cancellable ? `
        <form method="post" action="/batches/${batch.id}/cancel-reservation" class="mt-4">
          ${csrfField(session)}
          <button type="submit" class="btn btn-danger w-full">Annuler la réservation<span class="sr-only"> : ${escapeHtml(batch.nature)}</span></button>
        </form>` : '<p class="mt-4">Créneau de retrait terminé.</p>'}
        ${confirmPickupForm(session, batch, nameError)}
      </li>`)
    .join('');
  let notice = '';
  if (cancelled) {
    notice = '<p role="status" class="notice notice-success mb-4">Réservation annulée. Le lot est de nouveau disponible pour les associations.</p>';
  }
  if (collected) {
    notice = '<p role="status" class="notice notice-success mb-4">Collecte confirmée. Le commerce en est prévenu.</p>';
  }
  // Résumé annoncé, avec un lien vers le champ en erreur.
  if (nameError) {
    notice = `<p role="alert" class="notice notice-error mb-4">
      <a href="#collected_by_name-${nameError}" class="link">${COLLECTED_NAME_ERROR}</a></p>`;
  }
  return page({
    title: nameError ? 'Erreur – Mes réservations' : 'Mes réservations',
    heading: 'Mes réservations',
    wide: true,
    content: `
    ${notice}
    ${batches.length === 0 ? '<p class="card">Aucune réservation en cours.</p>' : `<ul class="card-grid">${items}</ul>`}
    <p class="mt-6"><a href="/available-batches" class="link">Voir les lots disponibles</a></p>
    <p class="mt-2"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

// Refus : le message annoncé, une aide éventuelle et un lien de retour.
function refusedPage({ title, message, hint = '', backLink }) {
  return page({
    title,
    content: `
    <p role="alert" class="notice notice-error mb-4">${escapeHtml(message)}</p>
    ${hint}
    <p>${backLink}</p>`,
  });
}

// Réservation refusée : le message, et le lien vers la capacité de froid si elle est en cause.
export function reservationRefusedPage({ message, coldCapacityLink = false }) {
  return refusedPage({
    title: 'Réservation impossible',
    message,
    hint: coldCapacityLink
      ? '<p class="mb-4">Si votre association est équipée, <a href="/cold-capacity" class="link">mettez à jour sa capacité de froid</a>.</p>'
      : '',
    backLink: '<a href="/available-batches" class="link">Revenir aux lots disponibles</a>',
  });
}

export function cancellationRefusedPage({ message }) {
  return refusedPage({
    title: 'Annulation impossible',
    message,
    backLink: '<a href="/reservations" class="link">Revenir à mes réservations</a>',
  });
}

export function collectionRefusedPage({ message }) {
  return refusedPage({
    title: 'Confirmation impossible',
    message,
    backLink: '<a href="/reservations" class="link">Revenir à mes réservations</a>',
  });
}
