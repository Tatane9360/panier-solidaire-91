import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp } from '../../shared/testing.js';
import { install } from '../../../scripts/install.js';
import { seedDemo } from '../../../scripts/demo.js';

let env;
before(async () => {
  env = await setupTestApp();
});
beforeEach(async () => {
  await env.reset();
  await install(env.db, env.clock, {
    TERRITORY_NAME: 'Essonne',
    COORDINATOR_EMAIL: 'coordination@example.org',
    COORDINATOR_PASSWORD: 'change-moi',
    COORDINATOR_ORGANIZATION_NAME: 'Panier Solidaire 91',
    COORDINATOR_ADDRESS: 'Évry',
  });
});
after(() => env.close());

async function logIn(email, password) {
  const client = env.client();
  assert.equal((await client.login(email, password)).location, '/', email);
  return client;
}

test('each demo account logs in and sees its fictitious data', async () => {
  await seedDemo(env.db, env.clock);

  const store = await logIn('commerce@example.org', 'demo-panier-91');
  const batches = (await store.get('/batches')).body;
  for (const status of ['Déclaré', 'Réservé', 'Collecté']) assert.match(batches, new RegExp(status));

  const association = await logIn('association@example.org', 'demo-panier-91');
  assert.match((await association.get('/available-batches')).body, /Pain et viennoiseries/);
  assert.match((await association.get('/reservations')).body, /Camille/);

  const coordinator = await logIn('coordination@example.org', 'change-moi');
  assert.match((await coordinator.get('/registrations')).body, /Boulangerie du Lavoir/);
});

test('running the demo script twice creates nothing more', async () => {
  await seedDemo(env.db, env.clock);
  await seedDemo(env.db, env.clock);

  const { rows } = await env.db.query('SELECT count(*)::int AS accounts FROM account');
  assert.equal(rows[0].accounts, 4);
});
