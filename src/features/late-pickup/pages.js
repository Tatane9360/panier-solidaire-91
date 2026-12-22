import { page, escapeHtml, csrfField, formatLocal } from '../../shared/html.js';

// Formulaire de collecte tardive : date réelle de collecte (heure de Paris) et motif, obligatoires.
export function latePickupPage({ session, batch, values, errors }) {
  const messages = Object.entries(errors).map(([name, message]) => `<li><a href="#${name}" class="link">${escapeHtml(message)}</a></li>`).join('');
  const summary = messages
    ? `<div role="alert" class="notice notice-error mb-4">
      <p class="font-semibold">La collecte n’a pas pu être enregistrée :</p>
      <ul class="list-disc pl-5">${messages}</ul>
    </div>`
    : '';
  const field = ({ name, label, type }) => `
      <div>
        <label for="${name}" class="label">${label}</label>
        <input id="${name}" name="${name}" type="${type}" required value="${escapeHtml(values[name] ?? '')}"${errors[name] ? ` aria-invalid="true" aria-describedby="erreur-${name}"` : ''}
          class="field mt-1 w-full">
        ${errors[name] ? `<p id="erreur-${name}" class="error-text mt-1">${escapeHtml(errors[name])}</p>` : ''}
      </div>`;
  return page({
    title: summary ? 'Erreur – Collecte tardive' : 'Collecte tardive',
    content: `
    <h1 class="page-title mb-2">Enregistrer une collecte tardive</h1>
    <p class="mb-2">Lot « ${escapeHtml(batch.nature)} » de ${escapeHtml(batch.store_name)}, réservé par ${escapeHtml(batch.association_name)}.</p>
    <p class="mb-6">Créneau du ${escapeHtml(formatLocal(batch.pickup_start))} au ${escapeHtml(formatLocal(batch.pickup_end_local))}.</p>
    ${summary}
    <form method="post" action="/monitoring/batches/${batch.id}/late-pickup" class="space-y-4">
      ${csrfField(session)}
      ${field({ name: 'collected_at', label: 'Date et heure réelles de la collecte (heure de Paris)', type: 'datetime-local' })}
      ${field({ name: 'reason', label: 'Motif', type: 'text' })}
      <button type="submit" class="btn btn-primary w-full">Enregistrer la collecte</button>
    </form>
    <p class="mt-6"><a href="/monitoring/batches" class="link">Revenir au suivi des lots</a></p>`,
  });
}
