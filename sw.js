/* Train Simulator Bangladesh — offline SW v9. Atomic shell + Three.js runtime cache. */
const VERSION='v9',SHELL_CACHE='train-shell-'+VERSION,RUNTIME_CACHE='train-runtime-'+VERSION;
const SHELL=['./','./index.html','./css/styles.css?v=9','./js/app.js?v=9','./js/scene3d.js?v=9','./js/pwa.js?v=9','./js/admin.js?v=9','./js/three.1.txt?v=9','./js/three.2.txt?v=9','./js/three.3.txt?v=9','./js/three.4.txt?v=9','./js/three.5.txt?v=9','./js/three.6.txt?v=9','./js/three.7.txt?v=9','./js/three.8.txt?v=9','./manifest.webmanifest?v=9','./assets/logo.svg?v=9','./assets/icon-192.png?v=9','./assets/icon-512.png?v=9','./assets/icon-maskable-512.png?v=9'];
const CORE=SHELL.filter(u=>!u.includes('/assets/icon-')),OPTIONAL=SHELL.filter(u=>u.includes('/assets/icon-'));
const RUNTIME_HOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net','unpkg.com'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(SHELL_CACHE).then(c=>c.addAll(CORE).then(()=>Promise.allSettled(OPTIONAL.map(u=>c.add(u))))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL_CACHE&&k!==RUNTIME_CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const url=new URL(req.url);
 if(req.mode==='navigate'){e.respondWith(fetch(req).then(res=>{if(res&&res.ok){const c=res.clone();caches.open(SHELL_CACHE).then(x=>x.put('./index.html',c));}return res;}).catch(()=>caches.match('./index.html',{ignoreSearch:true})));return;}
 if(url.origin===self.location.origin){e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res&&res.ok){const c=res.clone();caches.open(SHELL_CACHE).then(x=>x.put(req,c));}return res;})));return;}
 if(RUNTIME_HOSTS.includes(url.hostname)){e.respondWith(caches.open(RUNTIME_CACHE).then(cache=>cache.match(req).then(hit=>hit||fetch(req).then(res=>{if(res&&(res.ok||res.type==='opaque'))cache.put(req,res.clone());return res;}))));}});
