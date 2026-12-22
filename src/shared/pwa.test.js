import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { setupTestApp } from './testing.js';

let env;
before(async () => {
  env = await setupTestApp();
});
beforeEach(() => env.reset());
after(() => env.close());

test('the manifest declares icons that the server really serves, without login', async () => {
  const client = env.client();
  const manifest = JSON.parse((await client.get('/manifest.webmanifest')).body);
  const sizes = manifest.icons.map((icon) => icon.sizes);
  assert.deepEqual(sizes, ['192x192', '512x512']);
  for (const icon of manifest.icons) {
    const response = await client.get(icon.src);
    assert.equal(response.status, 200, icon.src);
    assert.equal(response.headers.get('content-type'), 'image/png', icon.src);
  }
});

test('every page links the iPhone home screen icon and registers the service worker', async () => {
  const { body } = await env.client().get('/login');
  assert.match(body, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png">/);
  assert.match(body, /<script src="\/register-sw\.js" defer><\/script>/);
  assert.equal((await env.client().get('/apple-touch-icon.png')).status, 200);
});

test('the offline page is public, in French, and tells the user to try again', async () => {
  const response = await env.client().get('/offline.html');
  assert.equal(response.status, 200);
  assert.match(response.body, /<html lang="fr">/);
  assert.match(response.body, /<h1[^>]*>Vous êtes hors ligne<\/h1>/);
  assert.match(response.body, /<a href="\/"[^>]*>Réessayer<\/a>/);
});

// Le service worker ne peut pas tourner sous node:test : on vérifie sa liste de fichiers gardés en cache.
test('the service worker precaches only the offline page and static files that the server serves', async () => {
  const source = await readFile(new URL('../../public/sw.js', import.meta.url), 'utf8');
  const list = source.match(/const STATIC_FILES = (\[[^\]]*\])/)[1];
  const files = JSON.parse(list.replaceAll("'", '"'));
  assert.deepEqual(files, [
    '/offline.html', '/app.css', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
    '/fonts/bricolage-grotesque.woff2', '/fonts/figtree.woff2', '/images/basket.webp',
  ]);
  for (const file of files) assert.equal((await env.client().get(file)).status, 200, file);
});
