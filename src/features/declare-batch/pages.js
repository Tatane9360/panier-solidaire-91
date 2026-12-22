import { batchFields, errorSummary } from '../../shared/batch-form-html.js';
import { page, escapeHtml, csrfField, STATUS_LABELS, formatLocal, formatDecimal } from '../../shared/html.js';
import { batchHead, detail } from '../../shared/batch-card.js';
import { ICONS } from '../../shared/icons.js';

function hiddenFields(values) {
  return Object.entries(values)
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`)
    .join('\n      ');
}

export function batchFormPage({ session, values, errors }) {
  const summary = errorSummary(errors, 'Le lot n’a pas pu être validé :');
  return page({
    title: summary ? 'Erreur – Déclarer un lot' : 'Déclarer un lot',
    heading: 'Déclarer un lot',
    content: `
    ${summary}
    <p class="mb-4">Tous les champs sont obligatoires.</p>
    <form method="post" action="/batches/review" class="space-y-4">
      ${csrfField(session)}
      <input type="hidden" name="submission_token" value="${escapeHtml(values.submission_token)}">
      ${batchFields({ values, errors })}
      <button type="submit" class="btn btn-primary w-full">Valider</button>
    </form>
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

// Informations d'un lot, partagées par le récapitulatif et « mes lots ».
function batchDetails(batch) {
  return `
          ${detail('Quantité', `${escapeHtml(batch.quantity)} ${escapeHtml(batch.quantity_unit)}`)}
          ${detail('Poids', `${escapeHtml(formatDecimal(batch.weight_kg))} kg`)}
          ${detail('Valeur', `${escapeHtml(formatDecimal(batch.value_eur))} €`)}
          ${detail('Date limite', `${escapeHtml(batch.date_type)} ${escapeHtml(formatLocal(batch.expiry_date))}`, ICONS.calendar)}
          ${detail('Créneau de retrait', `du ${escapeHtml(formatLocal(batch.pickup_start))} au ${escapeHtml(formatLocal(batch.pickup_end))}`, ICONS.clock)}`;
}

export function batchReviewPage({ session, values }) {
  return page({
    title: 'Vérifier le lot',
    content: `
    <section class="card mb-6">
      ${batchHead(values)}
      <dl class="details">${batchDetails(values)}
      </dl>
    </section>
    <form method="post" action="/batches" class="mb-4">
      ${csrfField(session)}
      ${hiddenFields(values)}
      <button type="submit" class="btn btn-primary w-full">Confirmer la déclaration</button>
    </form>
    <form method="post" action="/batches/review">
      ${csrfField(session)}
      ${hiddenFields(values)}
      <button type="submit" name="edit" value="1" class="btn btn-secondary w-full">Modifier</button>
    </form>`,
  });
}

export function myBatchesPage({ session, batches, declared, duplicate }) {
  let notice = '';
  if (declared) {
    notice = '<p role="status" class="notice notice-success mb-4">Lot déclaré.</p>';
  }
  if (duplicate) {
    notice = `<p role="status" class="notice notice-warning mb-4">Ce formulaire avait déjà été envoyé : le lot n’a été déclaré qu’une fois. Pour déclarer un autre lot, ouvrez un nouveau formulaire.</p>`;
  }
  const items = batches
    .map((batch) => `
      <li class="card rise">
        ${batchHead(batch)}
        <p class="mb-3">Statut : <strong>${STATUS_LABELS[batch.status]}</strong></p>
        <dl class="details">${batchDetails(batch)}
          ${batch.collected_at ? detail('Collecté le', escapeHtml(formatLocal(batch.collected_at)), ICONS.basket) : ''}
          ${batch.reserved_by_name ? detail('Bénévole', escapeHtml(batch.collected_by_name ?? batch.reserved_by_name), ICONS.user) : ''}
        </dl>
      </li>`)
    .join('');
  return page({
    title: 'Mes lots',
    wide: true,
    content: `
    ${notice}
    <p class="mb-6"><a href="/batches/new" class="btn btn-primary w-full sm:w-auto">Déclarer un lot</a></p>
    ${batches.length === 0 ? '<p class="card">Aucun lot déclaré pour l’instant.</p>' : `<ul class="card-grid">${items}</ul>`}
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}
