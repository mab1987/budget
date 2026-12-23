/* Guarda só os arquivos das telas. Nunca guarda respostas do servidor nem dados. */
const CACHE = 'telas-2';
const TELAS = ['./', 'css/app.css', 'fonts/jost.woff2', 'js/config.js', 'js/nucleo.js', 'js/api.js', 'js/demo.js', 'js/ui.js', 'js/telas.js', 'js/app.js', 'manifest.webmanifest', 'icone.svg', 'icone-192.png'];
const permitidas = new Set(TELAS.map(t => new URL(t, self.registration.scope).href));

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(TELAS.map(t => new Request(t, { cache: 'reload' }))))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && /^(telas-|orc-v)/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); u.search = ''; u.hash = '';
  // Google e Apps Script passam direto, sem tocar no cache.
  if (e.request.method !== 'GET' || !permitidas.has(u.href)) return;
  // Internet primeiro, para receber atualizações; a cópia só entra se a rede falhar ou demorar.
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const rede = fetch(u.href, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(u.href, r.clone()); return r; });
    const espera = new Promise(ok => setTimeout(ok, 3500));
    try { const r = await Promise.race([rede, espera]); if (r && r.ok) return r; } catch (x) { /* sem rede */ }
    rede.catch(() => {});
    return (await c.match(u.href)) || rede;
  })());
});
