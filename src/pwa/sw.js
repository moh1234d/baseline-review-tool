/* Baseline Review Tool – service worker (v9.77): makes the tool installable as an app. It does not cache anything:
   every request goes to the network, so the installed app always opens the latest published version and the sign-in. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
