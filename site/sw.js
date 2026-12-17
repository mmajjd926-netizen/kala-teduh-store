// Offline support. Written by tools/build.mjs; edit tools/sw.template.js instead.
const NAME = 'store-9a8c70c94d', PHOTOS = 'store-photos', SHELL = ["./","css/store.css","store.json","manifest.webmanifest","icons/icon.svg","assets/fonts/familjen-grotesk-latin.woff2","js/app.js","js/core.js","js/i18n.js","js/render.js","js/fx.js","js/music.js"], PICS = ["assets/img/pagi-cobalt-480.webp","assets/img/pagi-persimmon-480.webp","assets/img/pagi-celadon-480.webp","assets/img/pagi-top-480.webp","assets/img/pagi-macro-480.webp","assets/img/embun-celadon-480.webp","assets/img/embun-cobalt-480.webp","assets/img/embun-sand-480.webp","assets/img/embun-top-480.webp","assets/img/embun-macro-480.webp","assets/img/ambang-celadon-480.webp","assets/img/ambang-ink-480.webp","assets/img/ambang-top-480.webp","assets/img/ambang-macro-480.webp","assets/img/seduh-ink-480.webp","assets/img/seduh-persimmon-480.webp","assets/img/seduh-porcelain-480.webp","assets/img/seduh-top-480.webp","assets/img/seduh-macro-480.webp","assets/img/hujan-ink-480.webp","assets/img/hujan-cobalt-480.webp","assets/img/hujan-celadon-480.webp","assets/img/hujan-top-480.webp","assets/img/hujan-macro-480.webp","assets/img/bulan-celadon-480.webp","assets/img/bulan-cobalt-480.webp","assets/img/bulan-sand-480.webp","assets/img/bulan-top-480.webp","assets/img/bulan-macro-480.webp","assets/img/kerikil-cobalt-480.webp","assets/img/kerikil-moss-480.webp","assets/img/kerikil-top-480.webp","assets/img/kerikil-macro-480.webp","assets/img/angin-ink-480.webp","assets/img/angin-moss-480.webp","assets/img/angin-top-480.webp","assets/img/angin-macro-480.webp","assets/img/dal-porcelain-480.webp","assets/img/dal-celadon-480.webp","assets/img/dal-top-480.webp","assets/img/dal-macro-480.webp","assets/img/cincin-moss-480.webp","assets/img/cincin-cobalt-480.webp","assets/img/cincin-persimmon-480.webp","assets/img/cincin-top-480.webp","assets/img/cincin-macro-480.webp","assets/img/senja-butter-480.webp","assets/img/senja-porcelain-480.webp","assets/img/senja-ink-480.webp","assets/img/senja-top-480.webp","assets/img/senja-macro-480.webp","assets/img/jamur-persimmon-480.webp","assets/img/jamur-butter-480.webp","assets/img/jamur-celadon-480.webp","assets/img/jamur-top-480.webp","assets/img/jamur-macro-480.webp","assets/img/asap-ink-480.webp","assets/img/asap-celadon-480.webp","assets/img/asap-top-480.webp","assets/img/asap-macro-480.webp","assets/img/hadiah-persimmon-480.webp","assets/img/hadiah-cobalt-480.webp","assets/img/hadiah-celadon-480.webp","assets/img/hadiah-top-480.webp","assets/img/hadiah-macro-480.webp"];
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
