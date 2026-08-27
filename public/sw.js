const CACHE_NAME = 'lisans-takip-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(['/', '/index.html']);
    })
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});

self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || 'Lisans Takip';
  const options = {
    body: data.body || 'Lisans bildirimi',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: 'lisans-bildirim',
    requireInteraction: true,
    actions: [
      { action: 'snooze', title: '⏰ Ertele (yarın)' },
      { action: 'open', title: '📋 Aç' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'snooze') {
    event.waitUntil(
      fetch('/api/snooze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: event.notification.data?.id })
      })
    );
  } else {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});
