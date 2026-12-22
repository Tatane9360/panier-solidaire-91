// Service worker : notifications push, ressources statiques et page hors ligne.
// Seuls ces fichiers sont mis en cache : jamais une page de données (lots, réservations, attestations).

// À renommer (static-v3…) quand un fichier de STATIC_FILES change, pour que la copie hors ligne soit renouvelée.
const CACHE_NAME = 'static-v2';
const STATIC_FILES = [
  '/offline.html', '/app.css', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png',
  '/fonts/bricolage-grotesque.woff2', '/fonts/figtree.woff2', '/images/basket.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_FILES)));
});

// Supprime les copies des versions précédentes : caches.match lirait sinon la plus ancienne.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)),
  )));
});

// Réseau d'abord. Sans réseau : une page affiche la page hors ligne, un fichier statique vient du cache.
// Une page de données n'est jamais dans le cache : hors ligne, elle ne s'affiche pas.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(async () => {
      const cached = await caches.match(event.request.mode === 'navigate' ? '/offline.html' : event.request);
      return cached ?? Response.error(); // absent du cache : erreur réseau, comme sans service worker
    }),
  );
});

// Safari exige qu'un push affiche toujours une notification.
self.addEventListener('push', (event) => {
  const { title, body, url } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, lang: 'fr', data: { url } }));
});

// `url` est un chemin de l'application, par exemple /available-batches.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
