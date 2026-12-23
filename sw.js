/* Guarda só os arquivos das telas. Nunca guarda respostas do servidor nem dados. */
// Ao publicar uma mudança, aumente o número aqui e em todos os ?v= do index.html.
const V = '5', CACHE = 'telas-' + V;
const TELAS = ['./', 'css/app.css?v=' + V, 'fonts/jost.woff2', 'js/config.js?v=' + V, 'js/nucleo.js?v=' + V, 'js/api.js?v=' + V, 'js/demo.js?v=' + V, 'js/ui.js?v=' + V, 'js/telas.js?v=' + V, 'js/avisar.js?v=' + V, 'js/app.js?v=' + V, 'manifest.webmanifest', 'icone.svg', 'icone-192.png'];
const permitidas = new Set(TELAS.map(t => new URL(t, self.registration.scope).href));

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(TELAS.map(t => new Request(t, { cache: 'reload' }))))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && /^(telas-|orc-v)/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); u.hash = ''; if (e.request.mode === 'navigate') u.search = '';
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

/* Lembretes: o Chrome acorda este arquivo de tempos em tempos. Ele só lê datas guardadas no aparelho. */
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
async function lembrar(agora) {
  if (!(await caches.has('agenda'))) return;
  const c = await caches.open('agenda'), ler = async (u, v) => { const r = await c.match(u); return r ? r.json() : v; };
  const lista = await ler('agenda.json', []), vistos = await ler('vistos.json', {}), hoje = iso(agora), limite = iso(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 2));
  if (agora.getHours() < 7) return;
  // Cada lembrete aparece no máximo uma vez a cada três dias.
  const da = lista.filter(x => x.de <= hoje && x.ate >= hoje && !(vistos[x.id] >= limite));
  if (!da.length) return;
  await self.registration.showNotification('Finanças', { body: da.map(x => x.texto).join('\n'), icon: 'icone-192.png', tag: 'lembretes', renotify: true });
  const novos = {}; lista.forEach(x => { if (vistos[x.id]) novos[x.id] = vistos[x.id]; }); da.forEach(x => { novos[x.id] = hoje; });
  await c.put('vistos.json', new Response(JSON.stringify(novos)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'lembretes') e.waitUntil(lembrar(new Date())); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const a = cs.find(x => x.url.startsWith(self.registration.scope)); return a ? a.focus() : self.clients.openWindow('./'); }));
});
