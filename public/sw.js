const CACHE_NAME = 'duct-architect-v1';
const STATIC_CACHE = 'static-v1';
const DYNAMIC_CACHE = 'dynamic-v1';

// Files to cache immediately
const STATIC_FILES = [
  '/',
  '/features',
  '/about',
  '/faq',
  '/offline',
  '/site.webmanifest',
  '/favicon.ico'
];

// Optional files that might not exist
const OPTIONAL_FILES = [
  '/logo.png',
  '/hero_image.png',
  '/heat_load.jpg',
  '/HeatLoadCalculatorImg.jpg',
  '/DuctLayoutPlanningImg.jpg',
  '/ProjectManagementImg.jpg',
  '/InvoiceManagementImg.jpg',
  '/WorkerTrackingImg.jpg',
  '/TeamCollaborationImg.jpg'
];

// Install event - cache static files
self.addEventListener('install', (event) => {
  console.log('Service Worker installing...');
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => {
        console.log('Caching static files');
        // Cache essential files first
        return cache.addAll(STATIC_FILES);
      })
      .then(() => {
        console.log('Essential files cached successfully');
        // Cache optional files individually to avoid failures
        return caches.open(STATIC_CACHE).then(cache => {
          const optionalPromises = OPTIONAL_FILES.map(url => 
            cache.add(url).catch(error => {
              console.log(`Optional file not found: ${url}`, error);
              return null; // Don't fail the entire process
            })
          );
          return Promise.all(optionalPromises);
        });
      })
      .then(() => {
        console.log('All files cached successfully');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Error caching static files:', error);
        // Still skip waiting even if caching fails
        return self.skipWaiting();
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating...');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE && cacheName !== DYNAMIC_CACHE) {
              console.log('Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Skip chrome-extension and other non-http requests
  if (!url.protocol.startsWith('http')) {
    return;
  }

  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        // Return cached version if available
        if (cachedResponse) {
          console.log('Serving from cache:', request.url);
          return cachedResponse;
        }

        // Otherwise fetch from network
        return fetch(request)
          .then((response) => {
            // Don't cache non-successful responses
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }

            // Clone the response
            const responseToCache = response.clone();

            // Determine cache strategy based on file type
            const isStaticAsset = url.pathname.match(/\.(jpg|jpeg|png|gif|webp|avif|ico|svg|css|js|woff|woff2|eot|ttf|otf)$/);
            const isNextStatic = url.pathname.startsWith('/_next/static/');
            const isImage = url.pathname.match(/\.(jpg|jpeg|png|gif|webp|avif|ico|svg)$/);

            if (isStaticAsset || isNextStatic || isImage) {
              // Cache static assets for a long time
              caches.open(STATIC_CACHE)
                .then((cache) => {
                  cache.put(request, responseToCache);
                });
            } else if (url.pathname === '/' || url.pathname === '/features' || url.pathname === '/about' || url.pathname === '/faq' || url.pathname.startsWith('/dashboard') || url.pathname.startsWith('/auth')) {
              // Cache pages for shorter time
              caches.open(DYNAMIC_CACHE)
                .then((cache) => {
                  cache.put(request, responseToCache);
                });
            }

            return response;
          })
          .catch((error) => {
            console.error('Fetch failed:', error);
            
            // Return offline page for navigation requests
            if (request.mode === 'navigate') {
              return caches.match('/offline').catch(() => {
                // If offline page is not cached, return a simple HTML response
                return new Response(`
                  <!DOCTYPE html>
                  <html>
                    <head>
                      <title>Offline - Duct Architect</title>
                      <meta name="viewport" content="width=device-width, initial-scale=1">
                    </head>
                    <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
                      <h1>You're Offline</h1>
                      <p>Please check your internet connection and try again.</p>
                      <button onclick="window.location.reload()">Try Again</button>
                    </body>
                  </html>
                `, {
                  headers: { 'Content-Type': 'text/html' }
                });
              });
            }
            
            // Return a fallback for other requests
            return new Response('Network error', {
              status: 408,
              statusText: 'Request Timeout'
            });
          });
      })
  );
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    console.log('Background sync triggered');
    event.waitUntil(
      // Handle any pending offline actions
      handleBackgroundSync()
    );
  }
});

// Push notification handling
self.addEventListener('push', (event) => {
  if (event.data) {
    const data = event.data.json();
    const options = {
      body: data.body,
      icon: '/logo.png',
      badge: '/logo.png',
      vibrate: [100, 50, 100],
      data: {
        dateOfArrival: Date.now(),
        primaryKey: 1
      },
      actions: [
        {
          action: 'explore',
          title: 'View Details',
          icon: '/logo.png'
        },
        {
          action: 'close',
          title: 'Close',
          icon: '/logo.png'
        }
      ]
    };

    event.waitUntil(
      self.registration.showNotification(data.title, options)
    );
  }
});

// Handle background sync
async function handleBackgroundSync() {
  try {
    // Implement any pending offline actions here
    console.log('Handling background sync...');
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}