// Enregistre le service worker sur toutes les pages. Sans support (vieux navigateur), la page fonctionne comme avant.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
