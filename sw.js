/* AAWAL86 Finance Manager offline-first service worker.
 * Financial/API responses are deliberately not cached to avoid stale balances.
 */
const CACHE_PREFIX='aawal-finance-manager-';
const CACHE_NAME=CACHE_PREFIX+'v4';
const APP_SHELL=['./','./index.html','./manifest.webmanifest','./icons/icon.svg','./financial-core.js'];
const STATIC_DESTINATIONS=new Set(['style','script','image','font','manifest','worker','sharedworker']);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await Promise.allSettled(APP_SHELL.map(path=>cache.add(path)));
 })());
 self.skipWaiting();
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==self.location.origin)return;
 if(/\/api(?:\/|$)|\/exec(?:\/|$)|googleapis\.com|script\.google\.com/i.test(url.href))return;
 if(request.mode==='navigate'){
  event.respondWith((async()=>{
   const cache=await caches.open(CACHE_NAME);
   try{
    const response=await fetch(request);
    if(response&&response.ok)await cache.put(request,response.clone());
    return response;
   }catch(error){
    return await cache.match(request)||await cache.match('./index.html')||await cache.match('./');
   }
  })());
  return;
 }
 if(!STATIC_DESTINATIONS.has(request.destination))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE_NAME);
  const cached=await cache.match(request);
  const refresh=fetch(request).then(response=>{
   if(response&&response.ok)cache.put(request,response.clone());
   return response;
  }).catch(()=>null);
  if(cached){event.waitUntil(refresh);return cached;}
  return await refresh||Response.error();
 })());
});