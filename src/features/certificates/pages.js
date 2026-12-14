import { page, escapeHtml, csrfField, formatLocal, formatDecimal } from '../../shared/html.js';

const FIELD_CLASS = 'field mt-1 w-full';

function errorSummary(errors) {
  const items = Object.entries(errors)
    .map(([name, message]) => `<li><a href="#${name}" class="link">${escapeHtml(message)}</a></li>`)
    .join('');
  if (!items) return '';
  return `<div role="alert" class="notice notice-error mb-4">
      <p class="font-semibold">L’attestation n’a pas pu être produite :</p>
      <ul class="list-disc pl-5">${items}</ul>
    </div>`;
}

function field({ name, label, type, values, errors }) {
  const invalid = errors[name] ? ` aria-invalid="true" aria-describedby="erreur-${name}"` : '';
  return `
      <div>
        <label for="${name}" class="label">${label}</label>
        <input id="${name}" name="${name}" type="${type}" required value="${escapeHtml(values[name] ?? '')}"${invalid} class="${FIELD_CLASS}">
        ${errors[name] ? `<p id="erreur-${name}" class="error-text mt-1">${escapeHtml(errors[name])}</p>` : ''}
      </div>`;
}

// Formulaire : commerce et période (dates de Paris, bornes incluses).
export function certificateFormPage({ session, stores, values, errors }) {
  const options = stores
    .map((store) => `<option value="${store.id}"${String(store.id) === values.store_id ? ' selected' : ''}>${escapeHtml(store.organization_name)}</option>`)
    .join('');
  return page({
    title: Object.keys(errors).length > 0 ? 'Erreur – Attestation de don' : 'Attestation de don',
    content: `
    <h1 class="page-title mb-6">Produire une attestation de don</h1>
    ${errorSummary(errors)}
    <form method="post" action="/certificates" class="space-y-4">
      ${csrfField(session)}
      <div>
        <label for="store_id" class="label">Commerce</label>
        <select id="store_id" name="store_id" required${errors.store_id ? ' aria-invalid="true" aria-describedby="erreur-store_id"' : ''} class="${FIELD_CLASS}">
          <option value="">Choisir un commerce</option>${options}
        </select>
        ${errors.store_id ? `<p id="erreur-store_id" class="error-text mt-1">${escapeHtml(errors.store_id)}</p>` : ''}
      </div>
      ${field({ name: 'period_start', label: 'Début de la période (inclus)', type: 'date', values, errors })}
      ${field({ name: 'period_end', label: 'Fin de la période (incluse)', type: 'date', values, errors })}
      <button type="submit" class="btn btn-primary w-full">Produire l’attestation</button>
    </form>
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

// Avertissement non bloquant : la période chevauche des attestations émises.
export function overlapWarningPage({ session, values, numbers, batches }) {
  const items = batches
    .map((batch) => `<li>${escapeHtml(batch.nature)}, collecté le ${escapeHtml(formatLocal(batch.collected_at))} (attestation ${escapeHtml(batch.number)})</li>`)
    .join('');
  const hidden = ['store_id', 'period_start', 'period_end']
    .map((name) => `<input type="hidden" name="${name}" value="${escapeHtml(values[name])}">`)
    .join('');
  return page({
    title: 'Attention – Attestation de don',
    content: `
    <h1 class="page-title mb-6">Cette période a déjà été attestée</h1>
    <div role="alert" class="notice notice-warning mb-4">
      <p class="mb-2 font-semibold">Cette période chevauche l’attestation émise ${escapeHtml(numbers.join(', '))} pour ce commerce.</p>
      ${batches.length > 0
        ? `<p class="mb-2">Lots de cette période déjà attestés :</p><ul class="list-disc pl-5">${items}</ul>`
        : '<p>Aucun lot de cette période n’est déjà attesté.</p>'}
    </div>
    <form method="post" action="/certificates" class="mb-4">
      ${csrfField(session)}${hidden}
      <button type="submit" name="confirm" value="1" class="btn btn-primary w-full">Produire quand même l’attestation</button>
    </form>
    <p><a href="/certificates/new" class="link">Modifier la période</a></p>`,
  });
}

const kg = (value) => `${escapeHtml(formatDecimal(value))} kg`;
const euro = (value) => `${escapeHtml(formatDecimal(value))} €`;

// Page imprimable : poids et valeur arrondis à l'affichage seulement (kg à 1 décimale, € à 2).
export function certificatePage({ certificate, batches, issuer, backLink }) {
  const rows = batches
    .map((batch) => `
        <tr>
          <td class="p-2">${escapeHtml(batch.nature)}</td>
          <td class="p-2">${escapeHtml(batch.quantity)} ${escapeHtml(batch.quantity_unit)}</td>
          <td class="p-2">${escapeHtml(formatLocal(batch.collected_at))}</td>
          <td class="p-2 text-right">${kg(batch.weight_kg)}</td>
          <td class="p-2 text-right">${euro(batch.value_eur)}</td>
        </tr>`)
    .join('');
  const issuerLines = [issuer.address, issuer.registration].filter(Boolean).map((line) => `<br>${escapeHtml(line)}`).join('');
  return page({
    title: `Attestation de don ${certificate.number}`,
    wide: true,
    content: `
    <h1 class="page-title mb-1">Attestation de don</h1>
    <p class="mb-6 text-lg">N° ${escapeHtml(certificate.number)}</p>
    ${certificate.status === 'REPLACED' ? `<p role="note" class="notice notice-warning mb-6">Attestation remplacée${certificate.replaced_by ? ` par <a href="/certificates/${certificate.replaced_by}" class="link">l’attestation ${escapeHtml(certificate.replaced_by_number)}</a>` : ''}.</p>` : ''}
    <div class="mb-6 grid gap-6 sm:grid-cols-2">
      <section><h2 class="font-bold">Émetteur</h2><p>${escapeHtml(issuer.name)}${issuerLines}</p></section>
      <section><h2 class="font-bold">Donateur</h2><p>${escapeHtml(certificate.store_name)}<br>${escapeHtml(certificate.store_address)}</p></section>
    </div>
    <p class="mb-4">Dons collectés du ${escapeHtml(formatLocal(certificate.period_start))} au ${escapeHtml(formatLocal(certificate.period_end))} (bornes incluses).</p>
    <table class="data-table mb-6">
      <caption class="sr-only">Lots collectés</caption>
      <thead><tr><th scope="col" class="p-2">Nature</th><th scope="col" class="p-2">Quantité</th><th scope="col" class="p-2">Collecté le</th><th scope="col" class="p-2 text-right">Poids</th><th scope="col" class="p-2 text-right">Valeur</th></tr></thead>
      <tbody>${rows}
      </tbody>
    </table>
    <dl class="mb-6 grid max-w-sm grid-cols-2 gap-1 font-semibold">
      <dt>Poids total</dt><dd class="text-right">${kg(certificate.total_weight_kg)}</dd>
      <dt>Valeur totale</dt><dd class="text-right">${euro(certificate.total_value_eur)}</dd>
    </dl>
    <p class="mb-6">Émise le ${escapeHtml(formatLocal(certificate.issued_at))}.</p>
    <p class="print:hidden"><a href="${backLink.href}" class="link">${backLink.label}</a></p>`,
  });
}

// Liste du Commerce : numéro, période, date d'émission.
export function certificatesListPage({ certificates }) {
  const rows = certificates
    .map((certificate) => `
        <tr>
          <td class="p-2"><a href="/certificates/${certificate.id}" class="link">${escapeHtml(certificate.number)}</a>${certificate.status === 'REPLACED' ? ' (remplacée)' : ''}</td>
          <td class="p-2">du ${escapeHtml(formatLocal(certificate.period_start))} au ${escapeHtml(formatLocal(certificate.period_end))}</td>
          <td class="p-2">${escapeHtml(formatLocal(certificate.issued_at))}</td>
        </tr>`)
    .join('');
  return page({
    title: 'Mes attestations de don',
    content: `
    <h1 class="page-title mb-6">Mes attestations de don</h1>
    ${certificates.length === 0 ? '<p class="mb-6">Aucune attestation n’a encore été émise pour votre commerce.</p>' : `
    <table class="data-table mb-6">
      <caption class="sr-only">Attestations émises</caption>
      <thead><tr><th scope="col" class="p-2">Numéro</th><th scope="col" class="p-2">Période</th><th scope="col" class="p-2">Émise le</th></tr></thead>
      <tbody>${rows}
      </tbody>
    </table>`}
    <p><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}
