// Shell is cached on install; plan packs are kept in 'plans' by the app's save buttons.
const C='shell-c1a5738a43',F=["./", "index.html", "app.css", "app.js", "data.json.enc", "key.json", "manifest.webmanifest", "icon-192.png", "fonts/hebrew-400.woff2", "fonts/hebrew-600.woff2", "fonts/hebrew-700.woff2", "fonts/latin-400.woff2", "fonts/latin-600.woff2", "fonts/latin-700.woff2", "s-d.webp.enc", "s-hc.webp.enc", "s-hcm.webp.enc", "s-l.webp.enc", "s-lm.webp.enc"];
addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('shell-')&&x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:!e.request.url.includes('/p/')}).then(r=>r||fetch(e.request)))});
