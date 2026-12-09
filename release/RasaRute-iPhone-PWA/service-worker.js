const CACHE_NAME = 'rasarute-ios-v6';
const ASSETS = [
  './', './index.html', './style.css', './app.js', './preview-bridge.js', './online-config.js', './online-bridge.js',
  './manifest.webmanifest', './apple-touch-icon.png', './icon-192.png', './icon-512.png',
  './vendor/leaflet/leaflet.css', './vendor/leaflet/leaflet.js',
  './vendor/leaflet/images/layers.png', './vendor/leaflet/images/layers-2x.png',
  './vendor/leaflet/images/marker-icon.png', './vendor/leaflet/images/marker-shadow.png',
  ...Array.from({ length: 10 }, (_, i) => `./images/food/food-${String(i + 1).padStart(2, '0')}.jpg`)
];

self.addEventListener('install', event => {
  const freshAssets=ASSETS.map(asset=>new Request(asset,{cache:'reload'}));
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(freshAssets)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
