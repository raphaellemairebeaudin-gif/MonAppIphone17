self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('mon-app-'))await caches.delete(k);await self.clients.claim();await self.registration.unregister();for(const c of await self.clients.matchAll({type:'window'})){try{await c.navigate(c.url)}catch{}}})()));
