// Test de charge de la réservation, sans dépendance : node scripts/load/reserve.js
// À lancer sur une base de développement ou de test : il crée des comptes et des lots fictifs.
// Un commerce déclare des lots au rythme visé ; les associations consultent la liste
// et tentent de réserver le premier lot. Une seule réussit, les autres reçoivent 409.
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';

const env = process.env;
const BASE_URL = env.BASE_URL ?? 'http://localhost:3000';
const ASSOCIATIONS = Number(env.ASSOCIATIONS ?? 28);
const BATCHES_PER_HOUR = Number(env.BATCHES_PER_HOUR ?? 35);
const DURATION_MINUTES = Number(env.DURATION_MINUTES ?? 10);
const POLL_SECONDS = Number(env.POLL_SECONDS ?? 30);
const MAX_RESPONSE_MS = 2000;
const PASSWORD = 'mot-de-passe-de-charge';

// Temps de réponse par type de requête, et ce qui s'est passé pendant le test.
const timings = { declare: [], list: [], reserve: [] };
// winsByBatch : réservations obtenues par lot (une seule est permise).
const result = { batchesDeclared: 0, winsByBatch: new Map(), unexpected: [] };

// Un client garde son cookie de session et le dernier jeton CSRF vu dans une page.
// Avant un POST, il faut donc avoir chargé une page du formulaire.
function createClient() {
  let cookie = '';
  let csrf = '';

  async function send(method, path, form) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: 'manual',
      headers: form ? { cookie, 'content-type': 'application/x-www-form-urlencoded' } : { cookie },
      body: form ? new URLSearchParams(form) : undefined,
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const body = await response.text();
    csrf = body.match(/name="_csrf" value="([^"]+)"/)?.[1] ?? csrf;
    return { status: response.status, body };
  }

  return {
    get: (path) => send('GET', path),
    post: (path, form) => send('POST', path, { _csrf: csrf, ...form }),
  };
}

// Chronomètre une requête et note toute réponse qui n'est pas prévue pour ce type d'action.
async function timed(kind, expectedStatuses, request) {
  const start = performance.now();
  const response = await request();
  timings[kind].push(performance.now() - start);
  if (!expectedStatuses.includes(response.status)) result.unexpected.push(`${kind} : ${response.status}`);
  return response;
}

// Les comptes de préparation doivent réussir : sinon la mesure n'aurait aucun sens.
function mustBe(response, status, action) {
  if (response.status !== status) throw new Error(`${action} : réponse ${response.status}, ${status} attendu`);
}

async function register(email, role, name) {
  const client = createClient();
  await client.get('/register');
  const response = await client.post('/register', {
    organization_name: name, role, address: '1 rue de la Charge, 91000 Évry', email, password: PASSWORD,
  });
  mustBe(response, 200, `Inscription de ${email}`);
}

async function login(email, password) {
  const client = createClient();
  await client.get('/login');
  mustBe(await client.post('/login', { email, password }), 303, `Connexion de ${email}`);
  return client;
}

// Inscrit un commerce et les associations, puis les fait valider par la Coordination.
async function prepareAccounts() {
  if (!env.COORDINATOR_EMAIL || !env.COORDINATOR_PASSWORD) {
    throw new Error('COORDINATOR_EMAIL et COORDINATOR_PASSWORD sont requis (voir .env).');
  }
  const runId = Date.now().toString(36);
  const store = `commerce-charge-${runId}@example.org`;
  const associations = Array.from({ length: ASSOCIATIONS }, (_, i) => `association-charge-${runId}-${i + 1}@example.org`);

  await register(store, 'STORE', `Commerce de charge ${runId}`);
  for (const [i, email] of associations.entries()) await register(email, 'ASSOCIATION', `Association de charge ${runId}-${i + 1}`);

  const coordinator = await login(env.COORDINATOR_EMAIL, env.COORDINATOR_PASSWORD);
  const { body: pending } = await coordinator.get('/registrations');
  for (const email of [store, ...associations]) {
    // Chaque inscription est un <li> qui contient l'e-mail et le bouton « Valider ».
    const item = pending.split('<li').find((html) => html.includes(email));
    const id = item?.match(/\/registrations\/(\d+)\/approve/)?.[1];
    if (!id) throw new Error(`Inscription de ${email} introuvable dans « Inscriptions en attente »`);
    mustBe(await coordinator.post(`/registrations/${id}/approve`, {}), 303, `Validation de ${email}`);
  }
  return { store, associations };
}

async function declareBatches(storeEmail, until) {
  const store = await login(storeEmail, PASSWORD);
  const everyMs = 3_600_000 / BATCHES_PER_HOUR;
  while (Date.now() < until) {
    await store.get('/batches/new');
    // Demain en date UTC : jamais dépassé à Paris, créneau et date limite compris.
    const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    const response = await timed('declare', [303], () => store.post('/batches', {
      nature: 'Lot de charge', quantity: 4, quantity_unit: 'cagettes', weight_kg: '12,5', value_eur: 30,
      expiry_date: day, date_type: 'DLC', pickup_start: `${day}T14:00`, pickup_end: `${day}T18:00`,
      cold_requirement: 'AMBIENT', submission_token: randomBytes(16).toString('hex'),
    }));
    if (response.status === 303) result.batchesDeclared += 1;
    await sleep(everyMs);
  }
}

async function reserveBatches(associationEmail, until) {
  const association = await login(associationEmail, PASSWORD);
  while (Date.now() < until) {
    const list = await timed('list', [200], () => association.get('/available-batches'));
    const batchId = list.body.match(/action="\/batches\/(\d+)\/reserve"/)?.[1];
    if (batchId) {
      const response = await timed('reserve', [303, 409], () =>
        association.post(`/batches/${batchId}/reserve`, { reserved_by_name: 'Bénévole de charge' }));
      if (response.status === 303) result.winsByBatch.set(batchId, (result.winsByBatch.get(batchId) ?? 0) + 1);
    }
    // Les associations ne consultent pas toutes au même instant : de 70 % à 130 % de l'intervalle.
    await sleep(POLL_SECONDS * 1000 * (0.7 + Math.random() * 0.6));
  }
}

function percentile95(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

function report() {
  const wins = [...result.winsByBatch.values()];
  const doubleWins = wins.filter((count) => count > 1).length;
  let ok = result.unexpected.length === 0 && doubleWins === 0;
  for (const [kind, values] of Object.entries(timings)) {
    if (values.length === 0) continue;
    const p95 = percentile95(values);
    ok &&= p95 < MAX_RESPONSE_MS;
    console.log(`${kind.padEnd(8)} ${values.length} requêtes, p95 ${p95.toFixed(0)} ms, max ${Math.max(...values).toFixed(0)} ms`);
  }
  console.log(`lots déclarés ${result.batchesDeclared}, lots réservés ${wins.length}, lots réservés deux fois ${doubleWins}`);
  if (result.unexpected.length > 0) console.log(`réponses inattendues : ${result.unexpected.join(', ')}`);
  console.log(ok ? `RÉUSSI : p95 sous ${MAX_RESPONSE_MS} ms, aucune erreur` : 'ÉCHEC');
  process.exitCode = ok ? 0 : 1;
}

const { store, associations } = await prepareAccounts();
const until = Date.now() + DURATION_MINUTES * 60_000;
await Promise.all([declareBatches(store, until), ...associations.map((email) => reserveBatches(email, until))]);
report();
