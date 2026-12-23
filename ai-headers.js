// Service worker of the site. It keeps nothing: it only adds the two headers that let the AI use several processor cores
// (see threads.js), to the skills page and to the scripts in ai/. All other requests go straight to the network.
const NEEDS_HEADERS = /\/(nghe-noi-viet-c1-c2\.html|ai\/.*\.m?js)$/;
const HEADERS = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp', 'Cross-Origin-Resource-Policy': 'same-origin' };

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !NEEDS_HEADERS.test(url.pathname)) return;
  event.respondWith(fetch(event.request).then((response) => {
    if (!response.ok) return response;
    const headers = new Headers(response.headers);
    Object.entries(HEADERS).forEach(([name, value]) => headers.set(name, value));
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }));
});
