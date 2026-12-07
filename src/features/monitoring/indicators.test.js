import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp } from '../../shared/testing.js';

let env;
before(async () => {
  env = await setupTestApp();
});
beforeEach(() => env.reset());
after(() => env.close());

let tokenCount = 0;
async function insertBatch(storeId, { status = 'DECLARED', weight = 10, value = 20, createdAt = '2026-11-02T09:00:00Z', collectedAt = null }) {
  tokenCount += 1;
  const { rows } = await env.db.query(
    `INSERT INTO batch (store_id, nature, quantity, quantity_unit, weight_kg, value_eur,
                        expiry_date, date_type, pickup_start, pickup_end, cold_requirement,
                        status, submission_token, created_at, collected_at)
     VALUES ($1, 'Légumes', 4, 'cagettes', $2, $3, '2027-02-01', 'DLC',
             '2026-11-03T14:00+01', '2026-11-03T18:00+01', 'AMBIENT', $4, $5, $6, $7)
     RETURNING id`,
    [storeId, weight, value, status, `token-${tokenCount}`, createdAt, collectedAt],
  );
  return rows[0].id;
}

async function reserve(batchId, associationId, reservedAt, { cancelledAt = null } = {}) {
  await env.db.query(
    `INSERT INTO reservation (batch_id, association_id, reserved_at, reserved_by_name, cancelled_at)
     VALUES ($1, $2, $3, 'Awa', $4)`,
    [batchId, associationId, reservedAt, cancelledAt],
  );
}

async function coordinatorClient() {
  const coordinator = await env.createAccount({ role: 'COORDINATOR' });
  const client = env.client();
  await client.login(coordinator.email, coordinator.password);
  return client;
}

// Valeur d'un indicateur dans le CSV : "Lots créés;4;lots" → "4;lots".
function indicatorValue(csv, name) {
  const line = csv.split('\r\n').find((row) => row.startsWith(`${name};`));
  assert.ok(line, `indicateur absent : ${name}`);
  return line.slice(name.length + 1);
}

// Le quatrième trimestre 2026 va du 1er octobre 00 h (UTC+2) au 1er janvier 2027 00 h (UTC+1), heure de Paris.
test('quarterly indicators count collected lots by collection date in Paris time, bounds included', async () => {
  const store = await env.createAccount({ role: 'STORE' });
  const collected = (collectedAt, extra = {}) => insertBatch(store.id, { status: 'COLLECTED', collectedAt, ...extra });
  await collected('2026-09-30T22:00:00Z', { weight: 1000, value: 100.5 }); // 1er oct. 00 h 00 à Paris : dedans
  await collected('2026-12-15T10:00:00Z', { weight: 250, value: 20 });
  await collected('2026-12-31T22:59:00Z', { weight: 500, value: 10 }); // 31 déc. 23 h 59 à Paris : dedans
  await collected('2026-09-30T21:59:00Z', { weight: 9000, value: 900 }); // 30 sept. 23 h 59 : troisième trimestre
  await collected('2026-12-31T23:00:00Z', { weight: 9000, value: 900 }); // 1er janv. 00 h 00 : premier trimestre 2027
  await insertBatch(store.id, { status: 'CANCELLED', collectedAt: '2026-11-10T10:00:00Z', weight: 9000, value: 900 });
  const client = await coordinatorClient();

  const { status, body } = await client.get('/monitoring/indicators?year=2026&quarter=4');

  assert.equal(status, 200);
  assert.equal(indicatorValue(body, 'Tonnes collectées'), '1,750;t');
  assert.equal(indicatorValue(body, 'Lots collectés'), '3;lots');
  assert.equal(indicatorValue(body, 'Valeur des lots collectés'), '130,50;€');
});

test('quarterly indicators count created lots of every status and compute the collection rate', async () => {
  const store = await env.createAccount({ role: 'STORE' });
  // 4 lots créés dans le trimestre, tous statuts ; 2 lots collectés, dont un créé au trimestre précédent.
  await insertBatch(store.id, { status: 'DECLARED', createdAt: '2026-10-01T10:00:00Z' });
  await insertBatch(store.id, { status: 'EXPIRED', createdAt: '2026-10-20T10:00:00Z' });
  await insertBatch(store.id, { status: 'CANCELLED', createdAt: '2026-12-31T22:59:00Z' });
  await insertBatch(store.id, { status: 'COLLECTED', createdAt: '2026-11-05T10:00:00Z', collectedAt: '2026-11-06T10:00:00Z' });
  await insertBatch(store.id, { status: 'RESERVED', createdAt: '2026-09-30T21:59:00Z' }); // troisième trimestre
  await insertBatch(store.id, { status: 'COLLECTED', createdAt: '2026-09-15T10:00:00Z', collectedAt: '2026-10-02T10:00:00Z' });
  await insertBatch(store.id, { status: 'DECLARED', createdAt: '2026-12-31T23:00:00Z' }); // premier trimestre 2027
  const client = await coordinatorClient();

  const { body } = await client.get('/monitoring/indicators?year=2026&quarter=4');

  // 2 lots collectés / 4 lots créés dans le trimestre (le lot collecté créé en septembre ne compte pas parmi les créés).
  assert.equal(indicatorValue(body, 'Lots créés'), '4;lots');
  assert.equal(indicatorValue(body, 'Lots collectés'), '2;lots');
  assert.equal(indicatorValue(body, 'Taux de collecte'), '50,0;%');
});

test('quarterly indicators average the delay to the first reservation, dated by that reservation', async () => {
  const store = await env.createAccount({ role: 'STORE' });
  const association = await env.createAccount({ role: 'ASSOCIATION' });
  // Délai de 2 h.
  const a = await insertBatch(store.id, { createdAt: '2026-11-02T09:00:00Z' });
  await reserve(a, association.id, '2026-11-02T11:00:00Z');
  // Délai de 6 h : la première réservation compte même annulée, la seconde est ignorée.
  const b = await insertBatch(store.id, { createdAt: '2026-11-03T08:00:00Z' });
  await reserve(b, association.id, '2026-11-03T14:00:00Z', { cancelledAt: '2026-11-03T15:00:00Z' });
  await reserve(b, association.id, '2026-11-20T10:00:00Z');
  // Créé au troisième trimestre mais réservé (4 h plus tard) au quatrième : compte, car daté par la réservation.
  const c = await insertBatch(store.id, { createdAt: '2026-09-30T20:00:00Z' });
  await reserve(c, association.id, '2026-10-01T00:00:00Z');
  // Première réservation au trimestre suivant : ne compte pas.
  const d = await insertBatch(store.id, { createdAt: '2026-12-30T09:00:00Z' });
  await reserve(d, association.id, '2027-01-02T09:00:00Z');
  const client = await coordinatorClient();

  const { body } = await client.get('/monitoring/indicators?year=2026&quarter=4');

  assert.equal(indicatorValue(body, 'Délai moyen avant la première réservation'), '4,0;h');
});

test('quarterly indicators leave rate and delay empty instead of zero when there is nothing to divide by', async () => {
  const client = await coordinatorClient();

  const { status, body, headers } = await client.get('/monitoring/indicators?year=2026&quarter=1');

  assert.equal(status, 200);
  assert.equal(body, [
    'indicateur;valeur;unite',
    'Tonnes collectées;0,000;t',
    'Lots créés;0;lots',
    'Lots collectés;0;lots',
    'Taux de collecte;;%',
    'Valeur des lots collectés;0,00;€',
    'Délai moyen avant la première réservation;;h',
    '',
  ].join('\r\n'));
  assert.match(headers.get('content-type'), /^text\/csv; charset=utf-8/);
  assert.equal(headers.get('content-disposition'), 'attachment; filename=indicateurs-2026-T1.csv');
});

test('quarterly indicators refuse an invalid year or quarter', async () => {
  const client = await coordinatorClient();
  for (const query of ['year=2026&quarter=5', 'year=2026&quarter=0', 'year=26&quarter=1', 'year=abc&quarter=1', 'year=2026', 'quarter=2']) {
    assert.equal((await client.get(`/monitoring/indicators?${query}`)).status, 400, query);
  }
});

test('quarterly indicators are reserved to the coordination', async () => {
  const anonymous = await env.client().get('/monitoring/indicators?year=2026&quarter=4');
  assert.equal(anonymous.status, 303);
  assert.equal(anonymous.location, '/login');

  for (const role of ['STORE', 'ASSOCIATION']) {
    const account = await env.createAccount({ role });
    const client = env.client();
    await client.login(account.email, account.password);
    assert.equal((await client.get('/monitoring/indicators?year=2026&quarter=4')).status, 403, role);
  }
});

test('coordination chooses a quarter on a form that downloads the CSV', async () => {
  const client = await coordinatorClient();

  const { status, body } = await client.get('/monitoring/indicators');

  assert.equal(status, 200);
  assert.match(body, /<form method="get" action="\/monitoring\/indicators"/);
  assert.match(body, /<label for="year"/);
  assert.match(body, /<label for="quarter"/);
  // L'horloge de test est en novembre 2026 : l'année en cours est proposée et sélectionnée, le trimestre en cours aussi.
  assert.match(body, /<option value="2026" selected>2026<\/option>/);
  assert.match(body, /<option value="4" selected>/);
});

test('quarterly indicators are linked from the coordinator home page', async () => {
  const client = await coordinatorClient();

  const { body } = await client.get('/');

  assert.match(body, /href="\/monitoring\/indicators"/);
});
