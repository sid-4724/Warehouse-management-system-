const cachePrefix = 'warehouse-ms-shell-' + self.registration.scope + '-';
const cacheName = cachePrefix + '6307624be47d2a8a';
const assets = [
  "icons/apple-touch.png",
  "icons/warehouse-192.png",
  "icons/warehouse-512.png",
  "index.html",
  "manifest.webmanifest",
  "src/components/party-autocomplete.js",
  "src/core/app.js",
  "src/core/capitalization.js",
  "src/core/database.js",
  "src/core/safe-html.js",
  "src/core/security.js",
  "src/data/backup.js",
  "src/data/browser-backup.js",
  "src/data/desktop-backup.js",
  "src/data/snapshot-schema.js",
  "src/data/workbook.js",
  "src/install/downloads.js",
  "src/inward/inward.js",
  "src/ledger/party-ledger.js",
  "src/masters/banks.js",
  "src/masters/commodities.js",
  "src/masters/companies.js",
  "src/masters/kantas.js",
  "src/masters/labours.js",
  "src/masters/parties.js",
  "src/masters/rates.js",
  "src/masters/settings.js",
  "src/outward/outward.js",
  "src/receipts/receipts.js",
  "src/receipts/rules.js",
  "src/rent/rent.js",
  "src/rent/save-rent.js",
  "src/reports/kanta.js",
  "src/reports/labour.js",
  "src/reports/movement.js",
  "src/reports/rent-report.js",
  "src/reports/report-tools.js",
  "src/reports/reports.js",
  "src/reports/stock-summary.js",
  "src/reports/trolley.js",
  "src/stock/stock-summary.js",
  "src/vendor/purify.js",
  "src/vendor/xlsx.mjs",
  "styles/app.css"
];
// The host redirects index.html to the directory. Cache the final navigation URL.
const shellURL = self.registration.scope;
const urls = new Set(assets.map(file => new URL(file === 'index.html' ? './' : file, shellURL).href));
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    Array.from(urls, url => new Request(url, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(cachePrefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && (url.pathname === new URL(self.registration.scope).pathname ||
      url.pathname === new URL('index.html', self.registration.scope).pathname)) {
    event.respondWith(caches.open(cacheName).then(cache => cache.match(shellURL, { ignoreVary: true })));
  } else if (urls.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(request, { ignoreVary: true }) || fetch(request)));
  }
});
