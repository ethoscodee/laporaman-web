/**
 * sw.js — Service Worker LaporAman (GAS Scale Turbo 2 §4.7).
 * Aset statis: cache-first + segarkan di latar.
 * PENTING: Permintaan API Google Apps Script TIDAK PERNAH di-cache oleh Service Worker.
 */

var CACHE_NAME = 'laporaman-static-v2.0.3';
var STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=2.0.3',
  './js/config.js?v=2.0.3',
  './js/ikon.js?v=2.0.3',
  './js/charts.js?v=2.0.3',
  './js/core.js?v=2.0.3',
  './js/pages-public.js?v=2.0.3',
  './js/pages-admin.js?v=2.0.3',
  './js/app.js?v=2.0.3'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(STATIC_ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url = req.url;
  // Jangan pernah cache panggilan API GAS atau eksternal non-statis
  if (url.indexOf('script.google.com') !== -1 || url.indexOf('/exec') !== -1) return;

  // Navigasi HTML: network-first dengan fallback offline
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(function () { return caches.match('./index.html'); })
    );
    return;
  }

  // Aset statis origin sendiri: cache-first + revalidasi di latar
  if (url.indexOf(self.location.origin) === 0) {
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(req).then(function (cached) {
          var net = fetch(req).then(function (resp) {
            if (resp && resp.status === 200) cache.put(req, resp.clone());
            return resp;
          }).catch(function () { return cached; });
          return cached || net;
        });
      })
    );
  }
});
