// Données de démonstration, entièrement fictives : un Commerce, une Association,
// une inscription en attente et quelques lots autour de la date du jour.
// À lancer après pnpm run install:db (Territoire et compte Coordination).
// Relançable sans risque : si les comptes de démo existent déjà, rien n'est ajouté.
import { createDb } from '../src/shared/db.js';
import { systemClock } from '../src/shared/clock.js';
import { hashPassword } from '../src/shared/password.js';

const DEMO_PASSWORD = 'demo-panier-91';

// Date du jour à Paris décalée de `days` jours, au format AAAA-MM-JJ.
function parisDay(now, days) {
  const day = new Date(`${now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' })}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

export async function seedDemo(db, clock) {
  const now = clock.now();
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const parisTime = (days, time) => `${parisDay(now, days)}T${time}`;
  // Déclarés avant toute réservation ou collecte, quelle que soit l'heure de lancement.
  const declaredAt = parisTime(-3, '09:00');

  await db.withTransaction(async (client) => {
    const { rowCount } = await client.query("SELECT 1 FROM account WHERE email = 'commerce@example.org'");
    if (rowCount > 0) return;

    async function insertAccount(role, status, email, name, coldCapacity = ['AMBIENT']) {
      const { rows } = await client.query(
        `INSERT INTO account (territory_id, role, status, email, password_hash, organization_name, address,
                              cold_capacity, created_at)
         VALUES ((SELECT min(id) FROM territory), $1, $2, $3, $4, $5, '1 rue de l’Exemple, 91000 Évry-Courcouronnes',
                 $6, $7)
         RETURNING id`,
        [role, status, email, passwordHash, name, coldCapacity, now],
      );
      return rows[0].id;
    }

    // Les heures de créneau sont écrites en heure de Paris, comme dans le formulaire.
    async function insertBatch(token, fields) {
      const { rows } = await client.query(
        `INSERT INTO batch (store_id, nature, quantity, quantity_unit, weight_kg, value_eur, expiry_date, date_type,
                            pickup_start, pickup_end, cold_requirement, status, submission_token, created_at,
                            collected_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::timestamp AT TIME ZONE 'Europe/Paris',
                 $10::timestamp AT TIME ZONE 'Europe/Paris', $11, $12, $13,
                 $14::timestamp AT TIME ZONE 'Europe/Paris', $15::timestamp AT TIME ZONE 'Europe/Paris')
         RETURNING id`,
        [storeId, fields.nature, fields.quantity, fields.unit, fields.weight, fields.value, fields.expiry,
          fields.dateType, fields.start, fields.end, fields.cold, fields.status, token, declaredAt,
          fields.collectedAt ?? null],
      );
      return rows[0].id;
    }

    async function insertReservation(batchId, reservedAt, collectedByName = null) {
      await client.query(
        `INSERT INTO reservation (batch_id, association_id, reserved_at, reserved_by_name, collected_by_name)
         VALUES ($1, $2, $3::timestamp AT TIME ZONE 'Europe/Paris', 'Camille', $4)`,
        [batchId, associationId, reservedAt, collectedByName],
      );
    }

    const storeId = await insertAccount('STORE', 'ACTIVE', 'commerce@example.org', 'Épicerie des Tilleuls');
    const associationId = await insertAccount(
      'ASSOCIATION', 'ACTIVE', 'association@example.org', 'Entraide du Plateau', ['AMBIENT', 'CHILLED'],
    );
    await insertAccount('STORE', 'PENDING', 'boulangerie@example.org', 'Boulangerie du Lavoir');

    await insertBatch('demo-1', {
      nature: 'Pain et viennoiseries', quantity: 3, unit: 'sacs', weight: 6, value: 25,
      expiry: parisDay(now, 2), dateType: 'DDM', start: parisTime(1, '14:00'), end: parisTime(1, '18:00'),
      cold: 'AMBIENT', status: 'DECLARED',
    });
    await insertBatch('demo-2', {
      nature: 'Yaourts nature', quantity: 24, unit: 'pots', weight: 3, value: 12,
      expiry: parisDay(now, 5), dateType: 'DLC', start: parisTime(1, '09:00'), end: parisTime(1, '12:00'),
      cold: 'CHILLED', status: 'DECLARED',
    });
    const reservedId = await insertBatch('demo-3', {
      nature: 'Fruits et légumes', quantity: 4, unit: 'cagettes', weight: 18, value: 40,
      expiry: parisDay(now, 3), dateType: 'DLC', start: parisTime(1, '16:00'), end: parisTime(1, '19:00'),
      cold: 'AMBIENT', status: 'RESERVED',
    });
    await insertReservation(reservedId, parisTime(-1, '08:00'));
    const collectedId = await insertBatch('demo-4', {
      nature: 'Conserves de légumes', quantity: 2, unit: 'cartons', weight: 15, value: 35,
      expiry: parisDay(now, 300), dateType: 'DDM', start: parisTime(-1, '14:00'), end: parisTime(-1, '18:00'),
      cold: 'AMBIENT', status: 'COLLECTED', collectedAt: parisTime(-1, '15:30'),
    });
    await insertReservation(collectedId, parisTime(-2, '10:00'), 'Camille');
  });
}

if (import.meta.main) {
  const db = createDb(process.env.DATABASE_URL);
  await seedDemo(db, systemClock);
  await db.end();
  console.log('Données de démonstration prêtes.');
}
