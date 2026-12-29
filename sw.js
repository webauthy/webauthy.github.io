/**
 * https://developer.mozilla.org/zh-CN/docs/Web/API/Service_Worker_API/Using_Service_Workers
 */
 
var CACHE_NAME = 'webauthy-cache-v2';
var INITIAL_RESOURCES_TO_CACHE = [
    '/',
    '/index.html',
    '/error.html',
    '/audio/beep.mp3',
    '/css/en-us.css',
    '/css/zh-cn.css',
    '/images/alipay.svg',
    '/images/paypal.svg',
    '/images/wechat.svg',
    '/images/wechat_pay.png',
    '/js/browserfingerprint.js',
    '/js/ItemsManager.js',
    '/js/jsTOTP-es5.min.js',
    '/js/lang.js',
    '/js/localforage.min.js',
    '/js/scanner.js',
    '/js/sjcl.js',
    '/js/tools.js',
    '/js/UIItem.js',
    '/js/paulmillr-qr/qr.min.js',
    '/js/app.js'
];

// On install, fill the cache with the initial resources.
self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(INITIAL_RESOURCES_TO_CACHE);
    })());
});

// On fetch events, do a network-first approach, so we can more easily work on the app for the time being.
self.addEventListener('fetch', event => {
    const requestUrl = new URL(event.request.url);

    // API-style and cross-origin requests must bypass the cache.
    if (event.request.method !== 'GET' ||
        requestUrl.origin !== self.location.origin ||
        event.request.destination === '') {
        return;
    }

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);

        try {
            const fetchResponse = await fetch(event.request);
            if (fetchResponse.status === 200) {
                // Save the new resource in the cache (responses are streams, so we need to clone in order to use it here).
                await cache.put(event.request, fetchResponse.clone());
            }

            return fetchResponse;
        } catch (error) {
            // Fetching didn't work; use the cache instead.
            const cachedResponse = await cache.match(event.request);
            if (cachedResponse !== undefined) {
                return cachedResponse;
            }

            // Nothing in cache, so show the error page for navigations.
            if (event.request.mode === 'navigate') {
                return await cache.match('error.html');
            }

            throw error;
        }
    })());
});

/*
self.addEventListener('beforeinstallprompt', function(e) {
 // to do
})
*/