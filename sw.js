const version="cube818-fa95aefbc68a6fa-pages",assets=["index.html","icon.png","icon192.png","cube.png","manifest.webmanifest","jszip.min.js","LICENSE.txt","data.js","app.js","app.css"];
self.addEventListener('install',e=>e.waitUntil(caches.open(version).then(c=>c.addAll(assets.map(a=>new Request(a,{cache:'reload'}))))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('cube818-')&&k!==version)await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
  e.respondWith((async()=>{
    const cache=await caches.open(version)
    return await cache.match(e.request.mode==='navigate'?'index.html':e.request)||fetch(e.request)
  })())
})

