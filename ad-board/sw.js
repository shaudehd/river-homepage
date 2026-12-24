/* 리버 광고 현황판 서비스워커 — network-first (업데이트 즉시 반영, 오프라인 시 캐시 폴백) */
const CACHE = 'river-ad-board-v1';
const SCOPE_PATH = '/ad-board/';
const PRECACHE = [
  '/ad-board/',
  '/ad-board/index.html',
  '/ad-board/manifest.json',
  '/ad-board/icon-192.png',
  '/ad-board/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).catch(() => {}).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('river-ad-board-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE_PATH)) return;

  // network-first: 항상 최신을 받아오고, 성공 시 캐시 갱신 / 실패 시 캐시 사용
  event.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') return caches.match('/ad-board/index.html');
          return new Response('오프라인 상태입니다. Wi-Fi 또는 모바일 데이터를 확인해 주세요.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        })
      )
  );
});
