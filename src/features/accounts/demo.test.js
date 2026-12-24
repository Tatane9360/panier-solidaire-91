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

test('demo batches are declared, then reserved, then collected, all in the past', async () => {
  env.clock.set('2026-12-10T05:00:00Z'); // 6 h à Paris : avant l'ouverture des commerces
  await seedDemo(env.db, env.clock);

  const coordinator = await logIn('coordination@example.org', 'change-moi');
  const page = (await coordinator.get('/monitoring/batches')).body;
  const datesOf = (nature) => {
    const row = page.split('<tr>').find((part) => part.includes(`<td>${nature}</td>`));
    return [...row.matchAll(/<li>((?:Déclaré|Réservé|Collecté) le [^<]+)<\/li>/g)].map((match) => match[1]);
  };
  assert.deepEqual(datesOf('Pain et viennoiseries'), ['Déclaré le 07/12/2026 09:00']);
  assert.deepEqual(datesOf('Yaourts nature'), ['Déclaré le 07/12/2026 09:00']);
  assert.deepEqual(datesOf('Fruits et légumes'), ['Déclaré le 07/12/2026 09:00', 'Réservé le 09/12/2026 08:00']);
  assert.deepEqual(datesOf('Conserves de légumes'), [
    'Déclaré le 07/12/2026 09:00', 'Réservé le 08/12/2026 10:00', 'Collecté le 09/12/2026 15:30',
  ]);
});

test('running the demo script twice creates nothing more', async () => {
  await seedDemo(env.db, env.clock);
  await seedDemo(env.db, env.clock);

  const { rows } = await env.db.query('SELECT count(*)::int AS accounts FROM account');
  assert.equal(rows[0].accounts, 4);
});
