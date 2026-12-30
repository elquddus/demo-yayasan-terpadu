// Mode Demo Lokal — Yayasan Cendekia Nusantara
// Service worker minimal tanpa integrasi Web Push / VAPID server eksternal.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});
