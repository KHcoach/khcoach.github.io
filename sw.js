/* 오프라인에서도 열리게: 항상 네트워크를 먼저 쓰고(새 버전 바로 반영), 안 되면 저장해 둔 사본을 보여준다. */
const CACHE = 'khcoach-v1';
const CORE = ['/', '/silgi/', '/pilgi/', '/hamsu/', '/hamsu/cheatsheet/', '/engine.js', '/problems.js', '/help.js', '/walk.js', '/day.js', '/today.js', '/share.js', '/welcome.js', '/hamsu/map.js', '/pilgi/bank.js', '/pilgi/ox.js', '/icon-192.png', '/cell.svg', '/cell-smile.svg', '/cell-oh.svg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(r, r.mode === 'navigate' ? { cache: 'no-cache' } : {}).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || (r.mode === 'navigate' ? caches.match('/') : Response.error()))));
});
