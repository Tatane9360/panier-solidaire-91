import { escapeHtml, COLD_LABELS } from './html.js';
import { ICONS } from './icons.js';

// Classe et icône de chaque niveau de froid. Noms de classe écrits en entier : Tailwind les cherche dans le code.
const COLD_STYLES = {
  AMBIENT: { className: 'batch-head--ambient', icon: ICONS.ambient },
  CHILLED: { className: 'batch-head--chilled', icon: ICONS.chilled },
  FROZEN: { className: 'batch-head--frozen', icon: ICONS.frozen },
};

// En-tête de la carte d'un lot : sa nature et son niveau de froid.
export function batchHead(batch) {
  const { className, icon } = COLD_STYLES[batch.cold_requirement];
  return `
        <div class="batch-head ${className}">
          <span class="batch-head__icon">${icon}</span>
          <div>
            <h2 class="section-title">${escapeHtml(batch.nature)}</h2>
            <dl class="font-semibold"><dt class="sr-only">Froid</dt><dd>${COLD_LABELS[batch.cold_requirement]}</dd></dl>
          </div>
        </div>`;
}

// Une information d'une liste <dl class="details">. `value` est du HTML déjà échappé.
// Avec une icône, elle occupe toute la largeur.
export function detail(label, value, icon = '') {
  return `<div${icon ? ' class="details__wide"' : ''}><dt>${icon}${label}</dt><dd>${value}</dd></div>`;
}
