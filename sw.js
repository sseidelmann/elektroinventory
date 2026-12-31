const CACHE = 'elektroinventar-v1';
const SHELL = ['./', 'index.html', 'config.js', 'drive-sync.js', 'attachments.js', 'back-button.js', 'tools.js', 'pinouts.js', 'calculators.js', 'projects.js', 'formulas.js', 'labels.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
const CDN = [
    'https://cdn.tailwindcss.com/',
    'https://unpkg.com/lucide@latest',
    'https://unpkg.com/qrcode-generator@1.4.4/qrcode.js',
    'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'
];
const CDN_HOSTS = ['cdn.tailwindcss.com', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.addAll(SHELL);
        await Promise.allSettled(CDN.map(async url => cache.put(url, await fetch(url, { mode: 'no-cors' }))));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter(k => k.startsWith('elektroinventar-') && k !== CACHE).map(k => caches.delete(k)));
        await self.clients.claim();
    })());
});

// Eigene Dateien: erst Netz (damit Updates ankommen), offline aus dem Cache.
// Bibliotheken: erst Cache, im Hintergrund auffrischen.
// Google-Anmeldung und Drive-API werden nie gecacht.
self.addEventListener('fetch', event => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    const own = url.origin === self.location.origin;
    if (!own && !CDN_HOSTS.includes(url.hostname)) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE);
        const refresh = async () => {
            const response = await fetch(request);
            if (response.ok || response.type === 'opaque') await cache.put(request, response.clone());
            return response;
        };
        if (own) {
            try { return await refresh(); }
            catch (e) { return (await cache.match(request, { ignoreSearch: true })) || Response.error(); }
        }
        const cached = await cache.match(request);
        if (cached) {
            event.waitUntil(refresh().catch(() => {}));
            return cached;
        }
        return refresh();
    })());
});
