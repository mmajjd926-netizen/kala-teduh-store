// Offline support. Written by tools/build.mjs; edit tools/sw.template.js instead.
const NAME = 'store-__VERSION__', PHOTOS = 'store-photos', SHELL = __SHELL__, PICS = __PHOTOS__;
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => {
  e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('store-') && k !== NAME && k !== PHOTOS) await caches.delete(k); await self.clients.claim(); })());
  // Photos are fetched after the page is ready, a few at a time, so they never compete with the first visit.
  (async () => { const c = await caches.open(PHOTOS); for (const u of PICS) if (!await c.match(u)) await c.add(u).catch(() => {}); })();
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/assets/music/')) return;
  if (u.pathname.includes('/assets/img/')) return e.respondWith(photo(r, e));
  e.respondWith(fresh(r));
});
/** Pages, code and store.json: newest version first, saved copy when offline. */
async function fresh(r) {
  const c = await caches.open(NAME);
  try { const n = await fetch(r); if (n.ok) c.put(r, n.clone()); return n; } catch (x) { const hit = await c.match(r, { ignoreSearch: true }); if (hit) return hit; if (r.mode === 'navigate') return offlinePage(r.url); throw x; }
}
/** A page not visited before: send the visitor to the same product on the saved home page. */
async function offlinePage(url) { const home = self.registration.scope, m = /^(?:([a-z]{2})\/)?(?:p\/([a-z0-9-]+)\/)?$/.exec(new URL(url).href.slice(home.length).split(/[?#]/)[0]) || [], q = new URLSearchParams(); if (m[1]) q.set('lang', m[1]); if (m[2]) q.set('p', m[2]); return Response.redirect(`${home}?${q}`); }
/** Photos: saved copy at once, refreshed in the background. The small size stands in for the large one offline. */
async function photo(r, e) {
  const c = await caches.open(PHOTOS), hit = await c.match(r), net = fetch(r).then(n => { if (n.ok) c.put(r, n.clone()); return n; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  try { return await net; } catch (x) { const small = await c.match(r.url.replace(/-820\.webp$/, '-480.webp')); if (small) return small; throw x; }
}
