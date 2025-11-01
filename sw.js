const CACHE_NAME = 'qr2-kiosk-v7';
const urlsToCache = [
  './',
  './index.html',
  './qr2.jpg',
  './manifest.json',
  './icon-192x192.png',
  './icon-512x512.png',
  'https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@300;400;500;600&display=swap'
];

// Install event - cache resources immediately
self.addEventListener('install', (event) => {
  console.log('Service Worker installing for QR2');
  // Don't wait for old SW to finish
  self.skipWaiting();
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache QR2');
        // Cache core resources first
        const coreResources = [
          './',
          './index.html',
          './qr2.jpg',
          './manifest.json',
          './icon-192x192.png',
          './icon-512x512.png'
        ];
        return cache.addAll(coreResources);
      })
      .then(() => {
        console.log('Core resources cached for QR2');
        // Cache Google Fonts separately (non-critical)
        return caches.open(CACHE_NAME).then(cache => {
          return cache.add('https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@300;400;500;600&display=swap')
            .catch(err => console.log('Font caching failed, will use fallback:', err));
        });
      })
      .catch((error) => {
        console.error('Failed to cache core resources:', error);
      })
  );
});

// Activate event - take control immediately
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating for QR2');
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName.startsWith('qr2-kiosk-')) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('QR2 Service Worker activated');
      return self.clients.claim();
    })
  );
});

// Fetch event - serve from cache first, then network
self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        if (response) {
          console.log('Serving from cache:', event.request.url);
          return response;
        }
        
        console.log('Fetching from network:', event.request.url);
        return fetch(event.request)
          .then((response) => {
            // Don't cache non-successful responses
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // Clone the response for caching
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, responseToCache);
              });
            
            return response;
          })
          .catch(() => {
            // Network failed, try to serve from cache
            return caches.match(event.request);
          });
      })
      .catch(() => {
        // If both cache and network fail, return a fallback
        if (event.request.destination === 'document') {
          return caches.match('./index.html');
        }
        // For images, try to return a cached version
        if (event.request.destination === 'image') {
          return caches.match('./qr2.jpg');
        }
        // For stylesheets, return empty response to prevent errors
        if (event.request.destination === 'style') {
          return new Response('', {
            status: 200,
            statusText: 'OK',
            headers: { 'Content-Type': 'text/css' }
          });
        }
      })
  );
});

// Handle messages from main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});