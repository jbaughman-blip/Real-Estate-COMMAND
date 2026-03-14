const CACHE_NAME = 'firestone-v1';
const STATIC_CACHE = 'firestone-static-v1';
const DYNAMIC_CACHE = 'firestone-dynamic-v1';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      console.log('Caching static assets');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== STATIC_CACHE && key !== DYNAMIC_CACHE)
          .map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Skip WebSocket and API calls for caching (but allow network)
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/ws')) {
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      // Return cached response if available
      if (cached) {
        // Fetch in background to update cache
        fetch(request).then((response) => {
          if (response && response.status === 200) {
            caches.open(DYNAMIC_CACHE).then((cache) => {
              cache.put(request, response);
            });
          }
        }).catch(() => {});
        return cached;
      }

      // If not cached, fetch from network
      return fetch(request).then((response) => {
        if (!response || response.status !== 200) {
          return response;
        }

        // Clone and cache the response
        const responseClone = response.clone();
        caches.open(DYNAMIC_CACHE).then((cache) => {
          cache.put(request, responseClone);
        });

        return response;
      }).catch(() => {
        // Return offline page for navigation requests
        if (request.mode === 'navigate') {
          return caches.match('/');
        }
        return new Response('Offline', { status: 503 });
      });
    })
  );
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-offline-actions') {
    event.waitUntil(syncOfflineActions());
  }
});

async function syncOfflineActions() {
  const db = await openDB();
  const actions = await db.getAll('offline-actions');
  
  if (actions.length === 0) return;
  
  try {
    const response = await fetch('/api/sync/offline-actions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actions })
    });
    
    if (response.ok) {
      await db.clear('offline-actions');
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'sync-complete' });
        });
      });
    }
  } catch (error) {
    console.error('Sync failed:', error);
  }
}

// Push notification handler - Turf War Points
self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  
  // Determine notification style based on points
  const isPositive = data.points > 0;
  const icon = isPositive ? '/logo192.png' : '/logo192.png';
  
  const options = {
    body: data.body || data.message || 'New notification from Firestone',
    icon: icon,
    badge: '/logo192.png',
    vibrate: isPositive ? [100, 50, 100] : [200, 100, 200],
    data: data,
    tag: data.tag || 'turf-war-points',
    renotify: true,
    requireInteraction: false,
    actions: [
      { action: 'view', title: 'View Leaderboard' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'Turf War Update', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  if (event.action === 'dismiss') return;
  
  // Determine URL based on action
  let url = '/';
  if (event.action === 'view' || event.notification.tag === 'turf-war-points') {
    url = '/?tab=competition'; // Go to competition/leaderboard
  }
  
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      // Focus existing window if available
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.postMessage({ 
            type: 'NAVIGATE', 
            url: url,
            data: event.notification.data 
          });
          return client.focus();
        }
      }
      // Open new window if no existing window
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});

// Simple IndexedDB helper
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('firestone-offline', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve({
      getAll: (store) => {
        return new Promise((res, rej) => {
          const tx = request.result.transaction(store, 'readonly');
          const req = tx.objectStore(store).getAll();
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
        });
      },
      clear: (store) => {
        return new Promise((res, rej) => {
          const tx = request.result.transaction(store, 'readwrite');
          const req = tx.objectStore(store).clear();
          req.onsuccess = () => res();
          req.onerror = () => rej(req.error);
        });
      }
    });
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('offline-actions')) {
        db.createObjectStore('offline-actions', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
}
