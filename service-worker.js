// ============================================================
// service-worker.js — ปฏิทินอัยการ PWA
// ============================================================

const CACHE_NAME = 'prosecutor-calendar-v2';
const OFFLINE_URL = 'prosecutor-calendar.html';

// ไฟล์ที่ต้อง cache ไว้ใช้แบบออฟไลน์
const PRECACHE_ASSETS = [
  'prosecutor-calendar.html',
  'manifest.json',
  // Google Fonts (cache ถ้าเคยโหลดแล้ว)
  'https://fonts.googleapis.com/css2?family=Sarabun:wght@300;400;500;600;700&family=Noto+Serif+Thai:wght@400;600;700&display=swap'
];

// ============= INSTALL =============
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Pre-caching assets');
      // cache แต่ละไฟล์แยกกัน — ถ้าไฟล์ใดล้มเหลวก็ไม่กระทบไฟล์อื่น
      return Promise.allSettled(
        PRECACHE_ASSETS.map(url =>
          cache.add(url).catch(err => console.log('[SW] Could not cache:', url, err))
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// ============= ACTIVATE =============
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => {
            console.log('[SW] Deleting old cache:', name);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// ============= FETCH — Network First, fallback to Cache =============
self.addEventListener('fetch', (event) => {
  // ข้ามคำขอที่ไม่ใช่ GET
  if (event.request.method !== 'GET') return;

  // ข้ามคำขอ chrome-extension หรือ non-http
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        // โหลดสำเร็จ — อัปเดต cache ด้วย
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(() => {
        // ออฟไลน์ — ดึงจาก cache
        return caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) return cachedResponse;
          // ถ้าไม่มีใน cache และเป็นการขอหน้า HTML → ส่ง offline page
          if (event.request.destination === 'document') {
            return caches.match(OFFLINE_URL);
          }
          return new Response('Offline', { status: 503 });
        });
      })
  );
});

// ============= PUSH NOTIFICATIONS =============
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let data;
  try { data = event.data.json(); } catch { data = { title: 'ปฏิทินอัยการ', body: event.data.text() }; }

  const options = {
    body: data.body || '',
    icon: 'icon-192.png',
    badge: 'icon-192.png',
    vibrate: [200, 100, 200],
    data: { url: data.url || 'prosecutor-calendar.html' },
    actions: [
      { action: 'open', title: 'เปิดแอป' },
      { action: 'dismiss', title: 'ปิด' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'ปฏิทินอัยการ', options)
  );
});

// ============= NOTIFICATION CLICK =============
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'dismiss') return;

  const urlToOpen = event.notification.data?.url || 'prosecutor-calendar.html';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // ถ้ามีหน้าต่างเปิดอยู่แล้ว ให้ focus แทน
      for (const client of windowClients) {
        if (client.url.includes('prosecutor-calendar') && 'focus' in client) {
          return client.focus();
        }
      }
      // ไม่มีหน้าต่าง — เปิดใหม่
      if (clients.openWindow) return clients.openWindow(urlToOpen);
    })
  );
});

// ============= BACKGROUND SYNC =============
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-calendar') {
    event.waitUntil(
      // placeholder สำหรับ sync ข้อมูลในอนาคต (เช่น Google Calendar API)
      Promise.resolve().then(() => console.log('[SW] Background sync triggered'))
    );
  }
});

console.log('[SW] Service Worker loaded — ปฏิทินอัยการ v1');
