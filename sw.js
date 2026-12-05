// Offline support: cache the app shell, network-first for HTML so updates arrive quickly.
const VERSION = 'storyframe-v5-cinema';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  "./css/app.css",
  "./css/premium.css",
  "./css/v5.css",
  "./js/pacing.js",
  "./js/ui/cinema-player.js",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon.svg",
  "./js/app.js",
  "./js/audio.js",
  "./js/avatar.js",
  "./js/captions.js",
  "./js/director.js",
  "./js/sets.js",
  "./js/characters.js",
  "./js/engine.js",
  "./js/gif.js",
  "./js/motions.js",
  "./js/parser.js",
  "./js/player.js",
  "./js/rig.js",
  "./js/store.js",
  "./js/styles.js",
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
  "./js/ui/media-ui.js",
  "./js/ui/locations.js",
  "./js/ui/motion-edit.js",
  "./js/ui/motions.js",
  "./js/ui/poser.js",
  "./js/ui/project-ui.js",
  "./js/util.js",
  "./js/world.js",
  "./js/packs.js",
  "./js/tts.js",
  "./js/tts-worker.js",
  "./js/ui/import-sheet.js",
  "./assets/landscapes/01_sunset_city.jpg",
  "./assets/landscapes/02_cherry_blossom_pagoda.jpg",
  "./assets/landscapes/03_alpine_mountains.jpg",
  "./assets/landscapes/04_waterfall_castle.jpg",
  "./assets/landscapes/05_neon_cyberpunk_city.jpg",
  "./assets/landscapes/06_crystal_cave.jpg",
  "./assets/landscapes/07_desert_canyon.jpg",
  "./assets/landscapes/08_underwater_ruins.jpg",
  "./assets/landscapes/09_spiral_galaxy.jpg",
  "./assets/landscapes/10_alien_planet.jpg",
  "./assets/landscapes/11_sunlit_forest.jpg",
  "./assets/landscapes/12_snowy_cabin.jpg",
  "./assets/landscapes/13_misty_forest_bridge.jpg",
  "./assets/landscapes/14_tropical_beach.jpg",
  "./assets/landscapes/15_ancient_colosseum.jpg",
  "./assets/landscapes/16_mountain_lake.jpg",
  "./assets/landscapes/17_futuristic_city.jpg",
  "./assets/landscapes/18_jungle_ruins.jpg",
  "./assets/landscapes/19_aurora_cabin.jpg",
  "./assets/landscapes/20_floating_islands.jpg",
  "./assets/landscapes/21_hilltop_fortress.jpg",
  "./assets/landscapes/22_wildflower_meadow.jpg",
  "./assets/landscapes/23_moonlit_swamp.jpg",
  "./assets/landscapes/24_volcanic_landscape.jpg",
  "./assets/landscapes/25_zen_garden.jpg",
  "./assets/landscapes/26_space_station.jpg",
  "./assets/landscapes/27_gothic_cathedral.jpg",
  "./assets/landscapes/28_grand_canyon.jpg",
  "./assets/landscapes/29_jungle_waterfall.jpg",
  "./assets/landscapes/30_cloud_castle.jpg",
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && !/voices|transformers|onnx/i.test(k)) /* keep downloaded voices */.map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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
