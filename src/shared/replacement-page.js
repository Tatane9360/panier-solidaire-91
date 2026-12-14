import { page, escapeHtml, csrfField, formatLocal } from './html.js';

// Avertissement « annule et remplace » : la Coordination confirme en renvoyant la même saisie avec confirm=1.
export function replacementPage({ session, action, fields, certificates }) {
  const items = certificates
    .map((certificate) => `<li>${escapeHtml(certificate.number)} (du ${escapeHtml(formatLocal(certificate.period_start))} au ${escapeHtml(formatLocal(certificate.period_end))})</li>`)
    .join('');
  const hidden = Object.entries(fields)
    .map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value)}">`)
    .join('');
  return page({
    title: 'Attention – Attestations de don',
    content: `
    <h1 class="page-title mb-6">Des attestations de don vont être remplacées</h1>
    <div role="alert" class="notice notice-warning mb-4">
      <p class="mb-2 font-semibold">Cette opération change la liste, le poids ou la valeur des lots de ces attestations émises :</p>
      <ul class="list-disc pl-5">${items}</ul>
      <p class="mt-2">Chacune sera marquée « remplacée » et une nouvelle attestation sera émise pour la même période. L’ancienne reste consultable.</p>
    </div>
    <form method="post" action="${escapeHtml(action)}" class="mb-4">
      ${csrfField(session)}${hidden}
      <button type="submit" name="confirm" value="1" class="btn btn-primary w-full">Confirmer : annule et remplace</button>
    </form>
    <p><a href="/monitoring/batches" class="link">Abandonner</a></p>`,
  });
}
