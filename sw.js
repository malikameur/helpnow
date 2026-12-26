// Only the public app shell is cached. Never cache auth, API responses, or customer data.
const CACHE='helpnow-v3.0.0', SHELL=['./','./index.html','./style.css','./app.js','./directory.js','./config.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('helpnow-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!SHELL.some(p=>new URL(p,self.registration.scope).href===e.request.url))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});
