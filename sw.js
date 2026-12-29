const CACHE='tagammu-gharbia-v38';
const ASSETS=['./','./index.html','./app.js','./styles/design-system.css','./styles/brand-redesign.css','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-192.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // لوحة الإدارة مش بتتكاش أبدًا: نسخة قديمة منها ممكن تشتغل بكود قديم.
  const p=new URL(e.request.url).pathname;
  if(p.endsWith('/admin.html')||p.endsWith('/admin.js'))return;
  // network-first for pages so updates show up; fall back to cache offline
  e.respondWith(fetch(e.request).then(r=>{if(r&&r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c)).catch(()=>{})}return r}).catch(()=>caches.match(e.request).then(m=>m||(e.request.mode==='navigate'?caches.match('./index.html'):undefined))));
});
