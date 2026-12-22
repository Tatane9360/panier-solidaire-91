import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout } from 'node:timers/promises';
import { setupTestApp } from '../../shared/testing.js';
import { anonymize } from '../../../scripts/anonymize.js';

let env;
before(async () => {
  env = await setupTestApp({ config: { issuer: { name: 'Panier Solidaire 91', address: '', registration: '' } } });
});
beforeEach(() => env.reset());
after(() => env.close());

// Lot collecté le 10 novembre, comme les lots d'une attestation ; chaque test remplace ce qui l'intéresse.
const collectedBatch = (storeId, fields) => env.insertBatch(storeId, {
  nature: 'Pain',
  status: 'COLLECTED',
  weight_kg: 10,
  value_eur: 20,
  expiry_date: '2026-12-31',
  collected_at: '2026-11-10T12:00:00Z',
  ...fields,
});

const NOVEMBER = { period_start: '2026-11-01', period_end: '2026-11-30' };

async function setup() {
  env.clock.set('2026-11-20T10:00:00Z');
  const store = await env.createAccount({ role: 'STORE' });
  const coordinator = await env.createAccount({ role: 'COORDINATOR' });
  const client = await env.loginAs(coordinator);
  await client.get('/');
  return { store, client };
}

const issue = async (client, store) => (await client.post('/certificates', { store_id: store.id, ...NOVEMBER })).location;
const cancel = (client, batchId, extra = {}) =>
  client.post(`/monitoring/batches/${batchId}/cancel`, { reason: 'Doublon', ...extra });
const certificates = async () => (await env.db.query(
  'SELECT id, number, status, replaced_by, total_weight_kg FROM donation_certificate ORDER BY id',
)).rows;
const frozenBatches = async (certificateId) => (await env.db.query(
  'SELECT batch_id FROM certificate_batch WHERE certificate_id = $1 ORDER BY batch_id', [certificateId],
)).rows.map((row) => row.batch_id);

test('cancelling a certified batch warns first and changes nothing until the coordination confirms', async () => {
  const { store, client } = await setup();
  const kept = await collectedBatch(store.id, { nature: 'Pain' });
  const cancelled = await collectedBatch(store.id, { nature: 'Lait' });
  await issue(client, store);

  const warning = await cancel(client, cancelled);
  assert.equal(warning.status, 200);
  assert.match(warning.body, /PS91-2026-0001/);
  assert.match(warning.body, /Confirmer : annule et remplace/);
  assert.equal((await env.db.query('SELECT status FROM batch WHERE id = $1', [cancelled])).rows[0].status, 'COLLECTED');
  assert.equal((await certificates()).length, 1);

  assert.equal((await cancel(client, cancelled, { confirm: 1 })).status, 303);
  const [old, replacement] = await certificates();
  assert.equal(old.status, 'REPLACED');
  assert.equal(old.replaced_by, replacement.id);
  assert.equal(replacement.status, 'ISSUED');
  assert.equal(replacement.number, 'PS91-2026-0002');
  assert.equal(Number(replacement.total_weight_kg), 10);
  assert.deepEqual(await frozenBatches(replacement.id), [kept]);
  // L'ancienne attestation n'est jamais modifiée : mêmes lots, même total.
  assert.deepEqual(await frozenBatches(old.id), [kept, cancelled]);
  assert.equal(Number(old.total_weight_kg), 20);
  assert.equal(Number((await env.db.query('SELECT total_value_eur FROM donation_certificate WHERE id = $1', [old.id])).rows[0].total_value_eur), 40);
  assert.equal((await env.db.query('SELECT count(*)::int AS n FROM certificate_batch WHERE certificate_id = $1 AND weight_kg = 10 AND value_eur = 20', [old.id])).rows[0].n, 2);
});

test('correcting the weight of a certified batch warns first, then replaces the certificate', async () => {
  const { store, client } = await setup();
  const batchId = await collectedBatch(store.id);
  await issue(client, store);
  const form = { weight_kg: '8,5', value_eur: '20', reason: 'Erreur de pesée' };

  const warning = await client.post(`/monitoring/batches/${batchId}/edit`, form);
  assert.equal(warning.status, 200);
  assert.match(warning.body, /PS91-2026-0001/);
  // La page de confirmation renvoie la même saisie.
  for (const [name, value] of Object.entries(form)) assert.ok(warning.body.includes(`name="${name}" value="${value}"`));
  assert.equal(Number((await env.db.query('SELECT weight_kg FROM batch WHERE id = $1', [batchId])).rows[0].weight_kg), 10);
  assert.equal((await env.db.query('SELECT 1 FROM batch_history')).rowCount, 0);

  assert.equal((await client.post(`/monitoring/batches/${batchId}/edit`, { ...form, confirm: 1 })).status, 303);
  const [old, replacement] = await certificates();
  assert.equal(old.status, 'REPLACED');
  assert.equal(old.replaced_by, replacement.id);
  assert.equal(Number(old.total_weight_kg), 10);
  assert.equal(Number(replacement.total_weight_kg), 8.5);
});

// Une émission tient le verrou d'émission, puis référence le lot (clé étrangère) pendant qu'une autre
// opération a verrouillé ce lot et attend le verrou d'émission : sans précaution, interblocage.
for (const [action, form] of [
  ['edit', { weight_kg: '8', value_eur: '20', reason: 'Erreur de pesée' }],
  ['cancel', { reason: 'Doublon' }],
]) {
  test(`${action} on a certified batch does not deadlock with a certificate being issued`, async () => {
    const { store, client } = await setup();
    const batchId = await collectedBatch(store.id);
    let operation;
    await env.db.withTransaction(async (issuing) => {
      await issuing.query('SELECT pg_advisory_xact_lock(91001)');
      operation = client.post(`/monitoring/batches/${batchId}/${action}`, form);
      let waiting = 0;
      for (let i = 0; i < 100 && !waiting; i += 1) {
        await setTimeout(20);
        waiting = (await env.db.query("SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted")).rowCount;
      }
      assert.equal(waiting, 1);
      // Verrou que pose la clé étrangère de certificate_batch ; NOWAIT échoue si le lot est bloqué.
      await issuing.query('SELECT id FROM batch WHERE id = $1 FOR KEY SHARE NOWAIT', [batchId]);
    }).finally(() => operation);
    assert.equal((await operation).status, 303);
  });
}

test('a late pickup inside the period of an issued certificate replaces it, and the store still reads the old one', async () => {
  const { store, client } = await setup();
  const first = await collectedBatch(store.id);
  const late = await collectedBatch(store.id, { status: 'EXPIRED', collected_at: null, expired_at: '2026-11-03T18:05+01' });
  await env.db.query(
    "INSERT INTO reservation (batch_id, association_id, reserved_at, reserved_by_name) VALUES ($1, $2, '2026-11-02T10:00:00Z', 'Awa')",
    [late, (await env.createAccount({ role: 'ASSOCIATION' })).id],
  );
  const oldLocation = await issue(client, store);
  const form = { collected_at: '2026-11-03T16:30', reason: 'Collecte faite mais non confirmée' };

  const warning = await client.post(`/monitoring/batches/${late}/late-pickup`, form);
  assert.equal(warning.status, 200);
  assert.match(warning.body, /PS91-2026-0001/);
  assert.equal((await env.db.query('SELECT status FROM batch WHERE id = $1', [late])).rows[0].status, 'EXPIRED');

  assert.equal((await client.post(`/monitoring/batches/${late}/late-pickup`, { ...form, confirm: 1 })).status, 303);
  const [old, replacement] = await certificates();
  assert.equal(old.status, 'REPLACED');
  assert.deepEqual(await frozenBatches(old.id), [first]);
  assert.deepEqual(await frozenBatches(replacement.id), [first, late]);

  const session = env.client();
  await session.login(store.email, store.password);
  const page = await session.get(oldLocation);
  assert.match(page.body, /remplacée/);
  assert.match(page.body, new RegExp(`href="/certificates/${replacement.id}"`));
});

test('cancelling the last batch of a certificate marks it REPLACED without an empty replacement', async () => {
  const { store, client } = await setup();
  const only = await collectedBatch(store.id);
  await issue(client, store);

  assert.equal((await cancel(client, only, { confirm: 1 })).status, 303);
  const rows = await certificates();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'REPLACED');
  assert.equal(rows[0].replaced_by, null);
});

test('replacing a certificate of an anonymized store keeps the store name and address of the old one', async () => {
  const { store, client } = await setup();
  await collectedBatch(store.id);
  const cancelled = await collectedBatch(store.id);
  await issue(client, store);
  await anonymize(env.db, store.id);

  assert.equal((await cancel(client, cancelled, { confirm: 1 })).status, 303);
  const [, replacement] = await certificates();
  const { body } = await client.get(`/certificates/${replacement.id}`);
  assert.ok(body.includes(store.organization_name));
  assert.ok(body.includes(store.address));
  assert.doesNotMatch(body, /Compte anonymisé|Adresse supprimée/);
});

test('operations that do not change a certificate never warn', async () => {
  const { store, client } = await setup();
  await collectedBatch(store.id);
  const declared = await collectedBatch(store.id, { status: 'DECLARED', collected_at: null });
  const otherStore = await env.createAccount({ role: 'STORE' });
  const elsewhere = await collectedBatch(otherStore.id);
  await issue(client, store);

  assert.equal((await cancel(client, declared)).status, 303);
  assert.equal((await cancel(client, elsewhere)).status, 303);
  assert.equal((await certificates()).length, 1);
  assert.equal((await certificates())[0].status, 'ISSUED');
});
