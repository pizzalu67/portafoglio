// Service worker: conserva i file dell'app per l'uso offline.
// I dati dell'utente NON passano di qui: stanno nel localStorage del dispositivo.
const VERSION = 'v1.0.0';
const CACHE = 'portafoglio-' + VERSION;
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'js/util.js', 'js/store.js', 'js/charts.js', 'js/csv.js', 'js/app.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
