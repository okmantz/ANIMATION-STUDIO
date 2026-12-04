// Offline support: cache the app shell, network-first for HTML so updates arrive quickly.
const VERSION = 'storyframe-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  "./css/app.css",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg",
  "./js/app.js",
  "./js/audio.js",
  "./js/characters.js",
  "./js/engine.js",
  "./js/gif.js",
  "./js/motions.js",
  "./js/parser.js",
  "./js/player.js",
  "./js/rig.js",
  "./js/store.js",
  "./js/templates.js",
  "./js/ui/account.js",
  "./js/ui/auth.js",
  "./js/ui/board.js",
  "./js/ui/character-edit.js",
  "./js/ui/characters.js",
  "./js/ui/common.js",
  "./js/ui/create.js",
  "./js/ui/editor.js",
  "./js/ui/home.js",
  "./js/ui/kit.js",
  "./js/ui/library.js",
  "./js/ui/location-edit.js",
  "./js/ui/locations.js",
  "./js/ui/motion-edit.js",
  "./js/ui/motions.js",
  "./js/ui/poser.js",
  "./js/ui/project-ui.js",
  "./js/util.js",
  "./js/world.js",
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === location.origin;
  const isFont = /fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!sameOrigin && !isFont) return;
  // network first (fresh code after you push an update), cache fallback offline
  e.respondWith(
    fetch(req).then((res) => {
      if (res && res.ok && (sameOrigin || isFont)) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((r) => r || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
