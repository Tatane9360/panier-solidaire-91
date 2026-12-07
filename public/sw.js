// Service worker : notifications push, ressources statiques et page hors ligne.
// Seuls ces fichiers sont mis en cache : jamais une page de données (lots, réservations, attestations).

const CACHE = 'static-v1';
const STATIC_FILES = ['/offline.html', '/app.css', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(STATIC_FILES)));
});

// Réseau d'abord. Sans réseau : une page affiche la page hors ligne, un fichier statique vient du cache.
// Une page de données n'est jamais dans le cache : hors ligne, elle ne s'affiche pas.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request.mode === 'navigate' ? '/offline.html' : event.request)),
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
