// Offline cache. Bump VERSION whenever you change any file so users get the update.
const VERSION = 'v38';
const ASSETS = [
  './', 'index.html', 'css/styles.css', 'js/native.js', 'js/calc.js', 'js/tax.js', 'js/strategy.js', 'js/reminders.js', 'js/report.js', 'js/letter.js', 'js/letter-read.js', 'js/ask.js', 'js/guide.js', 'js/tour.js', 'js/config.js', 'js/cloud.js', 'js/sync.js', 'js/app.js',
  'js/pages/dashboard.js', 'js/pages/ask.js', 'js/pages/compound.js', 'js/pages/loan.js', 'js/pages/sip.js', 'js/pages/goal.js', 'js/pages/retire.js',
  'js/pages/simple.js', 'js/pages/portfolio.js', 'js/pages/strategy.js', 'js/pages/saved.js', 'js/pages/guide.js', 'js/pages/apps.js',
  'vendor/chart.umd.js', 'vendor/supabase.js',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];
// What reads loan letters is far bigger than the app, so it is kept only once someone has used it, and stays
// through updates of the app. Bump READER when a file in vendor/letter changes.
const READER = 'letter-1';
const isReader = (url) => url.pathname.includes('/vendor/letter/');
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== READER).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first (so updates show up), falling back to cache when offline.
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (isReader(url)) {
    e.respondWith(caches.open(READER).then(async (c) => {
      const kept = await c.match(e.request.url);
      if (kept) return kept;
      const res = await fetch(e.request);
      if (res.ok) await c.put(e.request.url, res.clone()).catch(() => {}); // no room: read the letter all the same
      return res;
    }));
    return;
  }
  e.respondWith(
    // no-cache: always revalidate with the server, so a deploy shows up on the next load.
    fetch(e.request, { cache: 'no-cache' })
      .then((res) => { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
