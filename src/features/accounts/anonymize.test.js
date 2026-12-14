import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { setupTestApp } from '../../shared/testing.js';
import { anonymize } from '../../../scripts/anonymize.js';

let env;
before(async () => {
  env = await setupTestApp();
});
beforeEach(() => env.reset());
after(() => env.close());

test('anonymized account can no longer log in nor use its open session, its batches stay', async () => {
  const store = await env.createAccount({ role: 'STORE', organization_name: 'Épicerie Martin' });
  const coordinator = await env.createAccount({ role: 'COORDINATOR' });
  await env.insertBatch(store.id);
  await env.subscribeDevice(store.id);
  const openSession = await env.loginAs(store);

  await anonymize(env.db, store.id);

  assert.equal((await openSession.get('/batches')).status, 403);
  const login = await env.client().login(store.email, store.password);
  assert.notEqual(login.location, '/');
  const anonymousLogin = await env.client().login(`anonyme-${store.id}@invalide`, store.password);
  assert.notEqual(anonymousLogin.location, '/');

  const monitoring = await (await env.loginAs(coordinator)).get('/monitoring/batches');
  assert.match(monitoring.body, /Compte anonymisé/);
  assert.doesNotMatch(monitoring.body, /Épicerie Martin/);

  const { rows } = await env.db.query('SELECT count(*)::int AS devices FROM push_subscription');
  assert.equal(rows[0].devices, 0);
});

test('anonymizing an unknown account fails and changes nothing', async () => {
  const store = await env.createAccount();

  await assert.rejects(anonymize(env.db, store.id + 1), /introuvable/);
  assert.equal((await env.client().login(store.email, store.password)).location, '/');
});
