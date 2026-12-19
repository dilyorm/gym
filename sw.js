/* Offline support: pages network-first, exercise photos cache-first. */
var CACHE = 'dgym-v4';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(['./', 'index.html', 'styles.css?v=4', 'data.js?v=4', 'app.js?v=4', 'icon.svg']); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.indexOf('/img/') >= 0) {
    e.respondWith(caches.match(e.request).then(function (r) {
      return r || fetch(e.request).then(function (res) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return res; });
    }));
    return;
  }
  e.respondWith(fetch(e.request).then(function (res) {
    var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); return res;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('./'); }); }));
});
