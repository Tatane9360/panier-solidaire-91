import { batchFields, errorSummary, weightAndValueFields } from '../../shared/batch-form-html.js';
import { page, escapeHtml, csrfField, STATUS_LABELS } from '../../shared/html.js';

// Un seul écran : correction (DECLARED, RESERVED ; poids et valeur seulement si COLLECTED) et annulation (DECLARED, RESERVED, COLLECTED).
export function editBatchPage({ session, batch, values, errors, correctable, cancellable, cancelError }) {
  const summary = errorSummary(errors, 'La correction n’a pas pu être enregistrée :');
  const collected = batch.status === 'COLLECTED';
  const correction = correctable
    ? `
    <form method="post" action="/monitoring/batches/${batch.id}/edit" class="mb-8 space-y-4">
      <h2 class="section-title">${collected ? 'Corriger le poids ou la valeur' : 'Corriger les champs'}</h2>
      ${csrfField(session)}
      ${collected ? weightAndValueFields({ values, errors }) : batchFields({ values, errors })}
      <div>
        <label for="reason" class="label">Motif (${collected ? 'obligatoire' : 'facultatif'})</label>
        <input id="reason" name="reason" type="text"${collected ? ' required' : ''} value="${escapeHtml(values.reason ?? '')}"${errors.reason ? ' aria-invalid="true" aria-describedby="erreur-reason"' : ''} class="field mt-1 w-full">
        ${errors.reason ? `<p id="erreur-reason" class="error-text mt-1">${escapeHtml(errors.reason)}</p>` : ''}
      </div>
      <button type="submit" class="btn btn-primary w-full">Enregistrer la correction</button>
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
      <button type="submit" class="btn btn-danger w-full">Annuler le lot</button>
    </form>`
    : '';
  const frozen = correctable || cancellable
    ? ''
    : `<p>Un lot « ${STATUS_LABELS[batch.status].toLowerCase()} » ne peut plus être modifié ni annulé.</p>`;
  return page({
    title: summary || cancelError ? 'Erreur – Corriger un lot' : 'Corriger un lot',
    heading: 'Corriger un lot',
    content: `
    <p class="mb-6">Statut : <strong>${STATUS_LABELS[batch.status]}</strong></p>
    ${summary}
    ${frozen}${correction}${cancellation}
    <p class="mt-6"><a href="/monitoring/batches" class="link">Revenir au suivi des lots</a></p>`,
  });
}
