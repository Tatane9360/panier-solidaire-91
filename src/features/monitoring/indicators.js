import { formatDecimal } from '../../shared/html.js';

// Bornes du trimestre en heure de Paris : début inclus, fin (1er jour du trimestre suivant) exclue.
const QUARTER_BOUNDS = `
  SELECT make_date($1::int, ($2::int - 1) * 3 + 1, 1)::timestamp AT TIME ZONE 'Europe/Paris' AS quarter_start,
         (make_date($1::int, ($2::int - 1) * 3 + 1, 1) + interval '3 months')::timestamp AT TIME ZONE 'Europe/Paris' AS quarter_end`;

// Marque d'octet UTF-8 : Excel l'exige pour afficher correctement les accents.
const BOM = String.fromCodePoint(0xFEFF);

// Année du lancement de la plateforme : première année proposée dans le formulaire.
export const FIRST_YEAR = 2026;

// Lit l'année et le trimestre de l'adresse ; null si l'un des deux est invalide.
export function readQuarter(query) {
  const year = String(query.year ?? '');
  const quarter = String(query.quarter ?? '');
  if (!/^20\d{2}$/.test(year) || !/^[1-4]$/.test(quarter)) return null;
  return { year: Number(year), quarter: Number(quarter) };
}

// Année et trimestre de l'instant donné, en heure de Paris.
export function currentQuarter(now) {
  const [year, month] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric' })
    .format(now)
    .split('-')
    .map(Number);
  return { year, quarter: Math.ceil(month / 3) };
}

// Indicateurs du trimestre : lots collectés (par date de collecte), lots créés (par date de déclaration), taux.
export async function readIndicators(db, { year, quarter }) {
  const { rows: [collected] } = await db.query(
    `WITH bounds AS (${QUARTER_BOUNDS})
     SELECT count(*)::int AS count,
            round(coalesce(sum(batch.weight_kg), 0) / 1000, 3) AS tonnes,
            round(coalesce(sum(batch.value_eur), 0), 2) AS value_eur
     FROM batch, bounds
     WHERE batch.status = 'COLLECTED'
       AND batch.collected_at >= bounds.quarter_start AND batch.collected_at < bounds.quarter_end`,
    [year, quarter],
  );
  const { rows: [created] } = await db.query(
    `WITH bounds AS (${QUARTER_BOUNDS})
     SELECT count(*)::int AS count
     FROM batch, bounds
     WHERE batch.created_at >= bounds.quarter_start AND batch.created_at < bounds.quarter_end`,
    [year, quarter],
  );
  // Délai en heures entre la déclaration et la première réservation (même annulée), daté par cette réservation.
  const { rows: [delay] } = await db.query(
    `WITH bounds AS (${QUARTER_BOUNDS}),
          first_reservation AS (
            SELECT batch_id, min(reserved_at) AS reserved_at FROM reservation GROUP BY batch_id
          )
     SELECT round(avg(extract(epoch FROM first_reservation.reserved_at - batch.created_at) / 3600)::numeric, 1) AS hours
     FROM first_reservation
     JOIN batch ON batch.id = first_reservation.batch_id, bounds
     WHERE first_reservation.reserved_at >= bounds.quarter_start AND first_reservation.reserved_at < bounds.quarter_end`,
    [year, quarter],
  );
  // Taux en pourcentage, 1 décimale ; vide s'il n'y a aucun lot créé (pas de division par zéro).
  const rate = created.count === 0 ? null : (100 * collected.count / created.count).toFixed(1);
  return { collected, created, rate, delayHours: delay.hours };
}

// CSV pour Excel en français : séparateur ";", virgule décimale, fins de ligne CRLF, BOM UTF-8.
export function indicatorsCsv({ collected, created, rate, delayHours }) {
  const rows = [
    ['indicateur', 'valeur', 'unite'],
    ['Tonnes collectées', formatDecimal(collected.tonnes), 't'],
    ['Lots créés', created.count, 'lots'],
    ['Lots collectés', collected.count, 'lots'],
    ['Taux de collecte', rate === null ? '' : formatDecimal(rate), '%'],
    ['Valeur des lots collectés', formatDecimal(collected.value_eur), '€'],
    ['Délai moyen avant la première réservation', delayHours === null ? '' : formatDecimal(delayHours), 'h'],
  ];
  return `${BOM}${rows.map((row) => row.join(';')).join('\r\n')}\r\n`;
}
