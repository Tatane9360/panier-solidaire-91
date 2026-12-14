import { page, escapeHtml, STATUS_LABELS, formatLocal } from '../../shared/html.js';
import { FILTER_NAMES } from './filters.js';
import { FIRST_YEAR } from './indicators.js';

function accountSelect({ name, label, accounts, selected }) {
  const options = accounts
    .map((account) => `<option value="${account.id}"${String(account.id) === selected ? ' selected' : ''}>${escapeHtml(account.organization_name)}</option>`)
    .join('');
  return `
      <div>
        <label for="${name}" class="label">${label}</label>
        <select id="${name}" name="${name}" class="field mt-1">
          <option value="">Tous</option>${options}
        </select>
      </div>`;
}

function filterForm({ filters, stores, associations }) {
  const statusOptions = Object.entries(STATUS_LABELS)
    .map(([value, label]) => `<option value="${value}"${value === filters.status ? ' selected' : ''}>${label}</option>`)
    .join('');
  return `
    <form method="get" action="/monitoring/batches" class="mb-6 flex flex-wrap items-end gap-4">
      ${accountSelect({ name: 'store', label: 'Commerce', accounts: stores, selected: filters.store })}
      ${accountSelect({ name: 'association', label: 'Association', accounts: associations, selected: filters.association })}
      <div>
        <label for="status" class="label">Statut</label>
        <select id="status" name="status" class="field mt-1">
          <option value="">Tous</option>${statusOptions}
        </select>
      </div>
      <div>
        <label for="from" class="label">Déclaré à partir du</label>
        <input id="from" name="from" type="date" value="${escapeHtml(filters.from ?? '')}" class="field mt-1">
      </div>
      <div>
        <label for="to" class="label">Déclaré jusqu’au</label>
        <input id="to" name="to" type="date" value="${escapeHtml(filters.to ?? '')}" class="field mt-1">
      </div>
      <button type="submit" class="btn btn-primary">Filtrer</button>
    </form>`;
}

// Dates clés d'un lot : seules celles qui existent sont affichées.
function keyDates(batch) {
  const dates = [
    ['Déclaré le', batch.created_at],
    ['Réservé le', batch.reserved_at],
    ['Collecté le', batch.collected_at],
    ['Expiré le', batch.expired_at],
  ];
  const lines = dates.filter(([, value]) => value).map(([label, value]) => `<li>${label} ${escapeHtml(formatLocal(value))}</li>`);
  lines.push(`<li>Créneau du ${escapeHtml(formatLocal(batch.pickup_start))} au ${escapeHtml(formatLocal(batch.pickup_end))}</li>`);
  return `<ul>${lines.join('')}</ul>`;
}

// Liens Précédent / Suivant : les filtres sont repris dans l'adresse.
function pagination({ filters, pageNumber, pageCount }) {
  const link = (number, label) => {
    const params = new URLSearchParams();
    for (const name of FILTER_NAMES) {
      if (filters[name] !== null) params.set(name, filters[name]);
    }
    params.set('page', number);
    return `<a href="/monitoring/batches?${escapeHtml(params.toString())}" class="link">${label}</a>`;
  };
  return `
    <nav aria-label="Pagination" class="mt-4 flex gap-4">
      ${pageNumber > 1 ? link(pageNumber - 1, 'Page précédente') : ''}
      <span>Page ${pageNumber} sur ${pageCount}</span>
      ${pageNumber < pageCount ? link(pageNumber + 1, 'Page suivante') : ''}
    </nav>`;
}

export function monitoringPage({ batches, filters, stores, associations, total, pageNumber, pageCount }) {
  const rows = batches
    .map((batch) => `
        <tr>
          <td class="p-2">${escapeHtml(batch.nature)}</td>
          <td class="p-2">${STATUS_LABELS[batch.status]}</td>
          <td class="p-2">${escapeHtml(batch.store_name)}</td>
          <td class="p-2">${batch.association_name ? escapeHtml(batch.association_name) : '—'}</td>
          <td class="p-2">${keyDates(batch)}</td>
          <td class="p-2">${actions(batch)}</td>
        </tr>`)
    .join('');
  const table = batches.length === 0
    ? '<p>Aucun lot ne correspond à ces filtres.</p>'
    : `
    <table class="data-table">
      <caption class="mb-2 text-left font-semibold">${total} lot${total > 1 ? 's' : ''}</caption>
      <thead>
        <tr><th scope="col" class="p-2">Nature</th><th scope="col" class="p-2">Statut</th><th scope="col" class="p-2">Commerce</th><th scope="col" class="p-2">Association</th><th scope="col" class="p-2">Dates clés</th><th scope="col" class="p-2">Actions</th></tr>
      </thead>
      <tbody>${rows}
      </tbody>
    </table>`;
  return page({
    title: 'Suivi des lots',
    wide: true,
    content: `
    <h1 class="page-title mb-6">Suivi des lots</h1>
    ${filterForm({ filters, stores, associations })}
    ${table}
    ${pagination({ filters, pageNumber, pageCount })}
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}

// Corriger ou annuler tant que le lot n'est ni expiré ni annulé ;
// un lot expiré avec réservation active peut encore recevoir une collecte tardive.
function actions(batch) {
  const label = `<span class="sr-only"> le lot ${escapeHtml(batch.nature)}</span>`;
  if (batch.status === 'EXPIRED' && batch.association_name) {
    return `<a href="/monitoring/batches/${batch.id}/late-pickup" class="link">Enregistrer une collecte tardive${label}</a>`;
  }
  if (['EXPIRED', 'CANCELLED'].includes(batch.status)) return '—';
  return `<a href="/monitoring/batches/${batch.id}/edit" class="link">Corriger ou annuler${label}</a>`;
}

// Formulaire de choix du trimestre ; l'année et le trimestre en cours sont présélectionnés.
// Les années proposées vont de FIRST_YEAR à l'année en cours.
export function indicatorsFormPage({ year, quarter }) {
  const years = [];
  for (let value = year; value >= FIRST_YEAR; value -= 1) years.push(value);
  const yearOptions = years
    .map((value) => `<option value="${value}"${value === year ? ' selected' : ''}>${value}</option>`)
    .join('');
  const quarterOptions = [1, 2, 3, 4]
    .map((value) => `<option value="${value}"${value === quarter ? ' selected' : ''}>${value === 1 ? '1er' : `${value}e`} trimestre</option>`)
    .join('');
  return page({
    title: 'Indicateurs trimestriels',
    content: `
    <h1 class="page-title mb-6">Indicateurs trimestriels</h1>
    <p class="mb-4">Téléchargez les indicateurs d’un trimestre (heure de Paris) au format CSV, à transmettre au Conseil départemental.</p>
    <form method="get" action="/monitoring/indicators" class="flex flex-wrap items-end gap-4">
      <div>
        <label for="year" class="label">Année</label>
        <select id="year" name="year" class="field mt-1">${yearOptions}</select>
      </div>
      <div>
        <label for="quarter" class="label">Trimestre</label>
        <select id="quarter" name="quarter" class="field mt-1">${quarterOptions}</select>
      </div>
      <button type="submit" class="btn btn-primary">Télécharger le CSV</button>
    </form>
    <p class="mt-6"><a href="/" class="link">Revenir à l’accueil</a></p>`,
  });
}
