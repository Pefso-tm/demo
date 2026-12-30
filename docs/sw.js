/* Giúp app cài được và mở nhanh. Chỉ giữ giao diện, không giữ dữ liệu khách hay giá.
   Luôn lấy bản mới trên mạng trước, mất mạng mới dùng bản đã giữ. */
var KHO = 'pefso-giao-dien-18';
var FILE = ['./', 'style.css', 'config.js', 'bao-gia.js', 'sacombank.js', 'sacombank-mau.js', 'gia-cong.js', 'cham-cong.js', 'phieu-luong.js', 'luong.js', 'gia-thanh.js', 'app.js', 'logo.png', 'logo-trang.png', 'manifest.webmanifest', 'icon/icon-192.png', 'phong/vietnamese-400.woff2', 'phong/latin-ext-400.woff2', 'phong/latin-400.woff2', 'phong/vietnamese-600.woff2', 'phong/latin-ext-600.woff2', 'phong/latin-600.woff2', 'pdf/jspdf.umd.min.js', 'pdf/phong-chu.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(KHO).then(function (c) { return c.addAll(FILE.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x.indexOf('pefso-giao-dien-') === 0 && x !== KHO; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request.url, { cache: 'no-cache' }).then(function (r) { if (r.ok) { var b = r.clone(); caches.open(KHO).then(function (c) { c.put(e.request, b); }); } return r; }, function () { return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()); }); }));
});
