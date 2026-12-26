/* Ļauj spēlei darboties bez interneta. Ja ir tīkls, vienmēr ņem jaunāko versiju. */
const C = 'kas-darza-1', CORE = ['./', 'manifest.json', 'icon.png'];
const FONT = 'https://fonts.googleapis.com/css2?family=Grandstander:wght@500;700;800&display=swap';

async function fonts(c) {
  const r = await fetch(FONT);
  if (!r.ok) return;
  const css = await r.clone().text();
  await c.put(FONT, r);
  await Promise.all([...css.matchAll(/url\((https:[^)]+)\)/g)].map(async m => {
    const f = await fetch(m[1]);
    if (f.ok) await c.put(m[1], f);
  }));
}

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C);
  await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
  await Promise.race([fonts(c).catch(() => {}), new Promise(r => setTimeout(r, 8000))]);
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('kas-darza-') && k !== C) await caches.delete(k);
  await self.clients.claim();
})()));

async function page(req) {
  const c = await caches.open(C), old = await c.match('./');
  const net = fetch(req.url, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await c.put('./', r.clone());
    return r;
  });
  if (!old) return net;
  net.catch(() => {});
  const slow = new Promise(r => setTimeout(() => r(old), 3000));
  return Promise.race([net.then(r => r.ok ? r : old).catch(() => old), slow]);
}

async function rest(req) {
  const c = await caches.open(C), hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) await c.put(req, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const q = e.request, u = new URL(q.url), root = new URL('./', self.location).href;
  if (q.method !== 'GET') return;
  if (q.mode === 'navigate') { if (u.href.split(/[?#]/)[0].replace(/index\.html$/, '') === root) e.respondWith(page(q)); }
  else if (u.href.startsWith(root) || /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(rest(q));
});
