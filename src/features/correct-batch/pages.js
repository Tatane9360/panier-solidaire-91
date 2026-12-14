import { batchFields, errorSummary } from '../../shared/batch-form-html.js';
import { page, escapeHtml, csrfField, STATUS_LABELS } from '../../shared/html.js';

const BUTTON = 'btn w-full';

// Un seul écran : correction des champs (DECLARED, RESERVED) et annulation (DECLARED, RESERVED, COLLECTED).
export function editBatchPage({ session, batch, values, errors, correctable, cancellable, cancelError }) {
  const summary = errorSummary(errors, 'La correction n’a pas pu être enregistrée :');
  const correction = correctable
    ? `
    <form method="post" action="/monitoring/batches/${batch.id}/edit" class="mb-8 space-y-4">
      <h2 class="section-title">Corriger les champs</h2>
      ${csrfField(session)}
      ${batchFields({ values, errors })}
      <div>
        <label for="reason" class="label">Motif (facultatif)</label>
        <input id="reason" name="reason" type="text" value="${escapeHtml(values.reason ?? '')}" class="field mt-1 w-full">
      </div>
      <button type="submit" class="${BUTTON} btn-primary">Enregistrer la correction</button>
    </form>`
    : '';
  const cancellation = cancellable
    ? `
    <form method="post" action="/monitoring/batches/${batch.id}/cancel" class="space-y-4">
      <h2 class="section-title">Annuler le lot</h2>
      ${cancelError ? `<p id="erreur-cancel-reason" role="alert" class="error-text">${escapeHtml(cancelError)}</p>` : ''}
      ${csrfField(session)}
      <div>
        <label for="cancel-reason" class="label">Motif (obligatoire)</label>
        <input id="cancel-reason" name="reason" type="text" required${cancelError ? ' aria-invalid="true" aria-describedby="erreur-cancel-reason"' : ''} class="field mt-1 w-full">
      </div>
      <button type="submit" class="${BUTTON} btn-danger">Annuler le lot</button>
    </form>`
    : '';
  const frozen = correctable || cancellable
    ? ''
    : `<p>Un lot « ${STATUS_LABELS[batch.status].toLowerCase()} » ne peut plus être modifié ni annulé.</p>`;
  return page({
    title: summary || cancelError ? 'Erreur – Corriger un lot' : 'Corriger un lot',
    content: `
    <h1 class="page-title mb-2">Corriger un lot</h1>
    <p class="mb-6">Statut : <strong>${STATUS_LABELS[batch.status]}</strong></p>
    ${summary}
    ${frozen}${correction}${cancellation}
    <p class="mt-6"><a href="/monitoring/batches" class="link">Revenir au suivi des lots</a></p>`,
  });
}
