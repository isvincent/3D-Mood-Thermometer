/**
 * Service Worker (PWA 離線快取與加速引擎)
 * 支援 GitHub Pages 子路徑部署與離線瀏覽（含本地模組與 Three.js / Tone.js CDN 快取）
 */

const CACHE_VERSION = 'mood-thermometer-3d-v1.0.0';
const RUNTIME_CDN_CACHE = 'mood-thermometer-cdn-v1.0.0';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  encodeURI('./心情溫度計.jpg'),
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './js/main.js',
  './js/scene3d.js',
  './js/displays3d.js',
  './js/bsrsData.js',
  './js/audio.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_VERSION && key !== RUNTIME_CDN_CACHE) {
              return caches.delete(key);
            }
            return null;
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // 針對 jsDelivr CDN (Three.js / Tone.js) 採用 Cache-First 策略，確保離線可執行 3D 與音訊
  if (url.hostname.includes('jsdelivr.net')) {
    event.respondWith(
      caches.open(RUNTIME_CDN_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const networkResp = await fetch(request);
          if (networkResp && networkResp.ok) {
            cache.put(request, networkResp.clone());
          }
          return networkResp;
        } catch (err) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // 同源靜態檔案採用 Stale-While-Revalidate，兼顧秒開體驗與版本更新
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        const fetchPromise = fetch(request)
          .then((networkResp) => {
            if (networkResp && networkResp.ok) {
              cache.put(request, networkResp.clone());
            }
            return networkResp;
          })
          .catch(() => null);

        if (cached) {
          return cached;
        }
        const fresh = await fetchPromise;
        if (fresh) return fresh;

        // 頁面導覽離線時回退至首頁 index.html
        if (request.mode === 'navigate') {
          return cache.match('./index.html');
        }
        return Response.error();
      })
    );
  }
});
