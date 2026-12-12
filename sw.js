const CACHE = 'cosmic-cadet-v5';
const ASSETS = ['./index.html','./game.js','./levels.js','./multiplayer.js','./firebase-config.js','./manifest.json','./icon.svg'];

self.addEventListener('install', e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e=>{
  e.waitUntil(
    caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))
  );
  self.clients.claim();
});

// Network-first: always try the latest file from the server first.
// Falls back to the cached copy only if the network request fails (offline).
self.addEventListener('fetch', e=>{
  if(e.request.method!=='GET') return;
  if(/firebaseio\.com|identitytoolkit|securetoken/.test(e.request.url)) return; // never cache live multiplayer traffic
  e.respondWith(
    fetch(e.request).then(res=>{
      caches.open(CACHE).then(c=>c.put(e.request, res.clone()));
      return res;
    }).catch(()=>caches.match(e.request))
  );
});;
