import { escapeHtml, COLD_LABELS } from './html.js';

// Champs du formulaire d'un lot, partagés par la déclaration et la correction.
export const DATE_TYPE_LABELS = { DLC: 'DLC (date limite de consommation)', DDM: 'DDM (date de durabilité minimale)' };

// Ordre et libellés des champs du formulaire, repris dans le résumé des erreurs.
export const LABELS = {
  nature: 'Nature des denrées',
  quantity: 'Quantité',
  quantity_unit: 'Unité de quantité',
  weight_kg: 'Poids (kg)',
  value_eur: 'Valeur (€)',
  expiry_date: 'Date limite',
  date_type: 'Type de date limite',
  pickup_start: 'Début du créneau de retrait',
  pickup_end: 'Fin du créneau de retrait',
  cold_requirement: 'Contrainte de froid',
  reason: 'Motif',
};

// Chaque erreur est reliée à son champ (aria-describedby) et annoncée dans le résumé (role="alert").
function errorAttributes(errors, name) {
  return errors[name] ? ` aria-invalid="true" aria-describedby="erreur-${name}"` : '';
}

function errorMessage(errors, name) {
  return errors[name]
    ? `<p id="erreur-${name}" class="error-text mt-1">${escapeHtml(errors[name])}</p>`
    : '';
}

function inputField({ name, values, errors, type = 'text', inputmode = '', hint = '' }) {
  const mode = inputmode ? ` inputmode="${inputmode}"` : '';
  const hintBlock = hint ? `<p id="aide-${name}" class="hint">${hint}</p>` : '';
  // Le lecteur d'écran annonce l'aide puis l'erreur avec le champ.
  const describedBy = [hint && `aide-${name}`, errors[name] && `erreur-${name}`].filter(Boolean).join(' ');
  const invalid = errors[name] ? ' aria-invalid="true"' : '';
  const described = describedBy ? ` aria-describedby="${describedBy}"` : '';
  return `
      <div>
        <label for="${name}" class="label">${LABELS[name]}</label>
        ${hintBlock}
        <input id="${name}" name="${name}" type="${type}"${mode} required value="${escapeHtml(values[name] ?? '')}"${invalid}${described}
          class="field mt-1 w-full">
        ${errorMessage(errors, name)}
      </div>`;
}

function radioField({ name, options, values, errors }) {
  const radios = Object.entries(options)
    .map(([value, label]) => {
      const checked = values[name] === value ? ' checked' : '';
      return `
        <div class="py-1">
          <input id="${name}-${value}" name="${name}" type="radio" value="${value}" required${checked}${errorAttributes(errors, name)}>
          <label for="${name}-${value}">${label}</label>
        </div>`;
    })
    .join('');
  return `
      <fieldset id="${name}">
        <legend class="label">${LABELS[name]}</legend>
        ${radios}
        ${errorMessage(errors, name)}
      </fieldset>`;
}

export function errorSummary(errors, title) {
  const messages = Object.keys(LABELS)
    .filter((name) => errors[name])
    .map((name) => `<li><a href="#${name}" class="link">${LABELS[name]} : ${escapeHtml(errors[name])}</a></li>`)
    .join('');
  if (!messages) return '';
  return `<div role="alert" class="notice notice-error mb-4">
      <p class="font-semibold">${title}</p>
      <ul class="list-disc pl-5">${messages}</ul>
    </div>`;
}

// Seuls champs corrigeables d'un lot collecté.
export function weightAndValueFields({ values, errors }) {
  return ['weight_kg', 'value_eur'].map((name) => inputField({ name, values, errors, inputmode: 'decimal' })).join('');
}

export function batchFields({ values, errors }) {
  const field = (name, options) => inputField({ name, values, errors, ...options });
  // La nature, puis deux colonnes dès que l'écran le permet ; l'ordre des champs reste celui de la lecture.
  return `${field('nature', { hint: 'Par exemple : fruits et légumes, pain, plats cuisinés.' })}
      <div class="grid gap-4 sm:grid-cols-2">
      ${field('quantity', { inputmode: 'numeric', hint: 'Par exemple : 12.' })}
      ${field('quantity_unit', { hint: 'Par exemple : cagettes, portions, palette.' })}
      ${weightAndValueFields({ values, errors })}
      ${field('expiry_date', { type: 'date' })}
      ${radioField({ name: 'date_type', options: DATE_TYPE_LABELS, values, errors })}
      ${field('pickup_start', { type: 'datetime-local' })}
      ${field('pickup_end', { type: 'datetime-local' })}
      ${radioField({ name: 'cold_requirement', options: COLD_LABELS, values, errors })}
      </div>`;
}
