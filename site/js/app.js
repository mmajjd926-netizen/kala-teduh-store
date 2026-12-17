// Starts the store: loads store.json, keeps the cart, and reacts to clicks. All markup comes from render.js.
import { ui, esc, tr, hash, defaultPick, choiceId, photoFor, validPick, lineKey, orderMessage, whatsappLink, searchIndex } from './core.js';
import { header, home, footer, product, results, cart as cartView, player as playerView, pageHref, icon } from './render.js';
import { press, tick, flyTo, morph, soundOn, setSound, storage } from './fx.js';
import { createMusic } from './music.js';

const $ = (s, r = document) => r.querySelector(s), html = document.documentElement, params = new URLSearchParams(location.search);
const c = { data: null, lang: html.lang, root: html.dataset.root, pages: html.dataset.pages == null ? null : html.dataset.pages.split(' ').filter(Boolean) };
const filter = { cat: params.get('c') || 'all', q: params.get('q') || '', sort: params.get('sort') || 'featured' };
const pageSlug = html.dataset.product || '', dlg = $('#product'), sheet = $('#cart'), fab = $('#fab'), playerBox = $('#player'), read = (k, d) => { try { return JSON.parse(storage.get(k)) ?? d; } catch { return d; } };
let lines = [], who = read('kt-who', {}), ref = storage.get('kt-ref'), index, music, undo = null, toastTimer;

// ---------- language, theme ----------
function pickLanguage() {
  const ok = l => c.data.store.languages.includes(l), fixed = html.dataset.langPage === '1';
  const asked = params.get('lang'), saved = storage.get('kt-lang'), nav = (navigator.languages || []).map(l => l.slice(0, 2).toLowerCase()).map(l => l === 'in' ? 'id' : l).find(ok);
  return [asked, fixed ? html.lang : null, saved, nav, c.data.store.defaultLanguage].find(l => l && ok(l));
}
function applyTheme(mode) {
  if (mode === 'auto') delete html.dataset.theme; else html.dataset.theme = mode;
  for (const s of document.querySelectorAll('source[data-scheme]')) { const tall = s.hasAttribute('data-tall') ? '(max-width:760px)' : ''; s.media = s.dataset.scheme === 'light' ? tall || 'all' : mode === 'light' ? 'not all' : [mode === 'auto' ? '(prefers-color-scheme:dark)' : '', tall].filter(Boolean).join(' and ') || 'all'; }
  const b = $('.theme'), u = ui(c.lang); if (b) { b.innerHTML = icon(mode); const l = `${u.theme}: ${u[{ auto: 'themeAuto', light: 'themeLight', dark: 'themeDark' }[mode]]}`; b.setAttribute('aria-label', l); b.title = l; }
  const dark = mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); $('meta[name=theme-color]').content = dark ? '#0a1513' : '#f2f5f2';
}
const theme = () => storage.get('kt-theme') || 'auto';
function paint() {
  html.lang = c.lang; $('#head').innerHTML = header(c); $('#foot').innerHTML = footer(c);
  const p = pageSlug && c.data.products.find(p => p.slug === pageSlug);
  $('#main').innerHTML = p ? `<section class="page-product">${product(c, p, { page: true })}</section>${home(c, filter).replace(/<section class="hero"[\s\S]*?<\/section>/, '')}` : home(c, filter);
  if (!p) document.title = `${tr(c.data.store.name, c.lang, c.data)} – ${tr(c.data.store.tagline, c.lang, c.data)}`;
}
function setLang(l) {
  const d = dlg.open && $('.pv', dlg), open = d && [d.dataset.product, d.dataset.pick.split('|')];
  c.lang = l; storage.set('kt-lang', l);
  morph(() => { paint(); refresh(); if (open) fillProduct(dlg, open[0], open[1]); });
  const q = new URLSearchParams(location.search); q.set('lang', l); history.replaceState(history.state, '', `?${q}`);
}
/** Everything that depends on language or state but is not part of the page templates. */
function refresh() { applyTheme(theme()); $('#snd').checked = soundOn(); drawCart(); drawFab(); if (music) drawPlayer(music.state); }

// ---------- catalogue ----------
function draw(animate = true) {
  const go = () => { const r = results(c, filter, index); $('#grid').innerHTML = r.html; $('#count').textContent = r.count; document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === filter.cat)); };
  animate ? morph(go) : go();
  const q = new URLSearchParams(location.search); for (const [k, v, d] of [['c', filter.cat, 'all'], ['q', filter.q, ''], ['sort', filter.sort, 'featured']]) v === d ? q.delete(k) : q.set(k, v); history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
}
const toCatalog = () => { $('#catalog').scrollIntoView(); $('#catalog').focus({ preventScroll: true }); };
const bySlug = s => c.data.products.find(p => p.slug === s);

// ---------- product view ----------
function fillProduct(box, slug, pick, photo = 0) {
  const p = bySlug(slug), page = box !== dlg, body = page ? $('.page-product') : $('#product-body'), qty = $('.buy output', body)?.textContent, same = $('.pv', body)?.dataset.product === slug;
  const keep = same && body.contains(document.activeElement) && document.activeElement.matches('input[data-opt]') ? document.activeElement.dataset.opt : null;
  body.innerHTML = product(c, p, { pick, page }); if (same && qty) $('.buy output', body).textContent = qty; if (keep != null) $(`input[data-opt="${keep}"]:checked`, body)?.focus({ preventScroll: true });
  watchStage(body); if (photo) showPhoto(body, photo, false);
}
function openProduct(slug, { push = true, from = null, pick } = {}) {
  const p = bySlug(slug); if (!p) return; pick = pick && validPick(p, pick) ? pick : defaultPick(p);
  const was = dlg.open, show = () => { fillProduct(dlg, slug, pick); dlg.setAttribute('aria-labelledby', 'pv-title-dialog'); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
  const thumb = from?.querySelector('img');
  if (thumb && !was && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    thumb.style.viewTransitionName = 'hero-photo'; dlg.classList.add('vt');
    const t = document.startViewTransition(() => { thumb.style.viewTransitionName = ''; show(); const i = $('.slide img', dlg); if (i) i.style.viewTransitionName = 'hero-photo'; });
    t.ready.catch(() => {}); t.finished.catch(() => {}).then(() => { const i = $('.slide img', dlg); if (i) i.style.viewTransitionName = ''; });
  } else show();
  if (push) { const q = new URLSearchParams(location.search); q.set('p', slug); history[was ? 'replaceState' : 'pushState']({ p: slug }, '', `?${q}`); }
}
function closeProduct() { if (history.state?.p) history.back(); else { dlg.close(); const q = new URLSearchParams(location.search); q.delete('p'); history.replaceState(null, '', `${location.pathname}${q.size ? `?${q}` : ''}`); } }
function watchStage(box) { const st = $('.stage', box); let raf; st?.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const i = Math.round(st.scrollLeft / st.clientWidth); box.querySelectorAll('.thumb').forEach((t, k) => t.setAttribute('aria-current', k === i)); }); }, { passive: true }); }
function showPhoto(box, i, smooth = true) { const st = $('.stage', box), n = st.children.length; st.scrollTo({ left: ((i + n) % n) * st.clientWidth, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' }); }
const currentPhoto = box => Math.round($('.stage', box).scrollLeft / $('.stage', box).clientWidth);

// ---------- cart ----------
const save = () => { storage.set('kt-cart', JSON.stringify(lines)); if (!lines.length) { ref = null; storage.set('kt-ref', ''); } };
const count = () => lines.reduce((n, l) => n + l.qty, 0);
function cleanCart() { const n = lines.length; lines = lines.filter(l => { const p = bySlug(l?.slug); return p && p.inStock !== false && validPick(p, l.pick) && l.qty > 0; }).map(l => ({ slug: l.slug, pick: l.pick, qty: Math.min(99, Math.floor(l.qty)) })); if (lines.length < n) { save(); toast(ui(c.lang).changed); } }
function drawFab(bump) { const n = count(), u = ui(c.lang); fab.classList.toggle('on', n > 0); fab.innerHTML = `<span>${icon('cart')}${u.cart} · ${n}</span>`; fab.setAttribute('aria-label', u.openCart(n)); $('.cart-top')?.setAttribute('aria-label', u.openCart(n)); if (bump) { fab.classList.remove('bump'); void fab.offsetWidth; fab.classList.add('bump'); } }
function drawCart() {
  const a = document.activeElement, li = a?.closest?.('#cart li'), key = li?.dataset.key, act = a?.dataset?.act, at = li ? [...li.parentNode.children].indexOf(li) : -1, openPv = $('.preview', sheet)?.open, top = $('#cart-body').scrollTop;
  $('#cart-body').innerHTML = cartView(c, lines, who); if (openPv && $('.preview', sheet)) $('.preview', sheet).open = true; $('#cart-body').scrollTop = top; updateMessage();
  if (at >= 0 && sheet.open) { const row = [...sheet.querySelectorAll('.lines li')]; ($(`[data-act="${act}"]`, row.find(r => r.dataset.key === key) || row[Math.min(at, row.length - 1)] || sheet) || $('[data-act="close"]', sheet))?.focus(); }
}
function updateMessage() { const a = $('#checkout'); if (!a) return; if (!ref) { ref = `${c.data.store.orderPrefix || 'ORD'}-${Array.from(crypto.getRandomValues(new Uint8Array(5)), x => '23456789ABCDEFGHJKMNPQRSTVWXYZ'[x % 30]).join('')}`; storage.set('kt-ref', ref); } const m = orderMessage({ lines, who, ref }, c.data, c.lang); a.href = whatsappLink(c.data.contact?.whatsapp, m); $('#msg').textContent = m; }
function addToCart(slug, pick, qty, photo) {
  const p = bySlug(slug); if (!p || p.inStock === false || !validPick(p, pick)) return;
  const l = lines.find(l => lineKey(l) === lineKey({ slug, pick })); if (l) l.qty = Math.min(99, l.qty + qty); else lines.push({ slug, pick, qty });
  save(); drawCart(); tick(true); if (navigator.vibrate && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(12);
  flyTo(photo, fab).then(() => drawFab(true)); toast(ui(c.lang).added(tr(p.name, c.lang, c.data)), { label: ui(c.lang).cart, run: openCart });
}
function openCart() { if (dlg.open) closeProduct(); hideToast(); if (!sheet.open) { drawCart(); sheet.showModal(); } }
function setQty(key, d) { const i = lines.findIndex(l => lineKey(l) === key); if (i < 0) return; if (lines[i].qty + d < 1) return removeLine(key); lines[i].qty = Math.min(99, lines[i].qty + d); save(); drawCart(); drawFab(); }
function removeLine(key) { const i = lines.findIndex(l => lineKey(l) === key); if (i < 0) return; const [l] = lines.splice(i, 1), keepRef = ref; save(); drawCart(); drawFab(); toast(ui(c.lang).removed(tr(bySlug(l.slug).name, c.lang, c.data)), { label: ui(c.lang).undo, run: () => { lines.splice(i, 0, l); ref = keepRef; save(); drawCart(); drawFab(); hideToast(); } }); }

// ---------- messages, music ----------
function hideToast() { $('#toast').classList.remove('on'); undo = null; }
function toast(text, action) { const t = $('#toast'), host = sheet.open ? sheet : dlg.open ? dlg : document.body; if (t.parentNode !== host) host.append(t); t.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button" data-act="toast">${esc(action.label)}</button>` : ''}`; undo = action?.run; void t.offsetWidth; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, 5000); }
function drawPlayer(s) { $('.music')?.classList.toggle('on', s.playing); $('.music')?.setAttribute('aria-expanded', !playerBox.hidden); const a = playerBox.contains(document.activeElement) ? document.activeElement.dataset.act || document.activeElement.id : null; if (a === 'vol') { $('.pl-now strong').textContent = s.track?.title || ''; return; } playerBox.innerHTML = playerView(c, s); playerBox.setAttribute('aria-label', ui(c.lang).music); if (a) $(`[data-act="${a}"]`, playerBox)?.focus(); }

// ---------- events (one listener each; elements say what they do with data-act) ----------
const acts = {
  open(e, b) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); const k = b.closest('.card'); openProduct(b.dataset.slug, { from: k, pick: k?.dataset.pick.split('|') }); },
  home(e) { if (pageSlug || e.metaKey || e.ctrlKey) return; e.preventDefault(); Object.assign(filter, { cat: 'all', q: '', sort: 'featured' }); $('#q').value = ''; $('#sort').value = 'featured'; draw(false); scrollTo({ top: 0 }); },
  lang(e, b) { e.preventDefault(); if (b.dataset.lang !== c.lang) setLang(b.dataset.lang); $(`.langs [data-lang="${c.lang}"]`)?.focus(); },
  theme() { const n = { auto: 'light', light: 'dark', dark: 'auto' }[theme()]; storage.set('kt-theme', n); morph(() => applyTheme(n)); toast(`${ui(c.lang).theme}: ${ui(c.lang)[{ auto: 'themeAuto', light: 'themeLight', dark: 'themeDark' }[n]]}`); },
  music() { playerBox.hidden = !playerBox.hidden; drawPlayer(music.state); if (!playerBox.hidden) $('[data-act="play"]', playerBox).focus(); }, play: () => music.toggle(), skip: () => music.next(),
  cart: openCart, close(e, b) { const d = b.closest('dialog'); d === dlg ? closeProduct() : d.close(); },
  cat(e, b) { e.preventDefault(); filter.cat = b.dataset.cat; draw(false); toCatalog(); }, tab(e, b) { filter.cat = b.dataset.cat; draw(); }, reset() { Object.assign(filter, { cat: 'all', q: '' }); $('#q').value = ''; draw(); $('#q').focus(); },
  dot(e, b) { const k = b.closest('.card'), p = bySlug(k.dataset.slug), i = p.options.findIndex(o => o.type === 'color'), pick = k.dataset.pick.split('|'); pick[i] = b.dataset.color; k.dataset.pick = pick.join('|'); k.querySelectorAll('.dot').forEach(d => d.setAttribute('aria-pressed', d === b)); swapPhoto($('.pic img', k), photoFor(p, pick)); },
  quick(e, b) { const k = b.closest('.card'); addToCart(k.dataset.slug, k.dataset.pick.split('|'), 1, $('.pic img', k)); },
  thumb(e, b) { showPhoto(b.closest('.pv'), +b.dataset.i); }, prev(e, b) { const v = b.closest('.pv'); showPhoto(v, currentPhoto(v) - 1); }, next(e, b) { const v = b.closest('.pv'); showPhoto(v, currentPhoto(v) + 1); },
  'pv-less'(e, b) { const o = b.parentNode.querySelector('output'); o.textContent = Math.max(1, +o.textContent - 1); }, 'pv-more'(e, b) { const o = b.parentNode.querySelector('output'); o.textContent = Math.min(99, +o.textContent + 1); },
  'line-less': (e, b) => setQty(b.closest('li').dataset.key, -1), 'line-more': (e, b) => setQty(b.closest('li').dataset.key, 1), remove: (e, b) => removeLine(b.closest('li').dataset.key),
  clear() { const old = lines, oldRef = ref; lines = []; save(); drawCart(); drawFab(); $('[data-act="close"]', sheet).focus(); toast(ui(c.lang).cartEmpty, { label: ui(c.lang).undo, run: () => { lines = old; ref = oldRef; save(); drawCart(); drawFab(); hideToast(); } }); }, toast: () => undo?.(),
  async share(e, b) { const slug = b.closest('.pv').dataset.product, url = new URL(pageHref(c, slug), location.href).href, title = tr(bySlug(slug).name, c.lang, c.data); try { if (navigator.share) return await navigator.share({ title, url }); await navigator.clipboard.writeText(url); toast(ui(c.lang).copied); } catch (x) { if (x.name !== 'AbortError') toast(url); } },
};
function swapPhoto(im, name) { const plain = /\.[a-z0-9]{3,4}$/i.test(name), b = `${c.root}assets/img/${name}`; if (plain) im.removeAttribute('srcset'); else im.srcset = `${b}-480.webp 480w, ${b}-820.webp 820w`; im.src = plain ? b : `${b}-480.webp`; }
function listen() {
  document.addEventListener('click', e => { const f = e.target.closest('.btn, .tabs button'); if (f && !f.disabled) { if (f.matches('.btn')) press(f, e.clientX, e.clientY); tick(); } const b = e.target.closest('[data-act]'); if (b) acts[b.dataset.act]?.(e, b); else if (!playerBox.hidden && !playerBox.contains(e.target) && e.target.isConnected) { playerBox.hidden = true; drawPlayer(music.state); } });
  document.addEventListener('submit', e => { if (e.target.dataset.actForm !== 'add') return; e.preventDefault(); const v = e.target.closest('.pv'); addToCart(v.dataset.product, v.dataset.pick.split('|'), +$('output', e.target).textContent, $('.slide img', v)); });
  document.addEventListener('change', e => { const t = e.target; if (t.dataset.opt != null) { const v = t.closest('.pv'), pick = v.dataset.pick.split('|'); pick[+t.dataset.opt] = t.value; fillProduct(t.closest('dialog') || document.body, v.dataset.product, pick); } else if (t.id === 'sort') { filter.sort = t.value; draw(); } else if (t.id === 'snd') setSound(t.checked); });
  let wait; document.addEventListener('input', e => { const t = e.target; if (t.id === 'q') { clearTimeout(wait); wait = setTimeout(() => { filter.q = t.value.trim(); draw(false); }, 60); } else if (t.dataset.who) { who[t.dataset.who] = t.value; storage.set('kt-who', JSON.stringify(who)); updateMessage(); } else if (t.id === 'vol') music.volume(+t.value); });
  document.addEventListener('keydown', e => { if (e.key === '/' && !e.target.matches('input, textarea, select') && !document.querySelector('dialog[open]')) { e.preventDefault(); $('#q').focus(); } if (e.target.matches('.stage') && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); const v = e.target.closest('.pv'); showPhoto(v, currentPhoto(v) + (e.key === 'ArrowRight' ? 1 : -1)); } if (e.key === 'Escape' && !playerBox.hidden) { playerBox.hidden = true; drawPlayer(music.state); $('.music').focus(); } });
  for (const d of [dlg, sheet]) { d.addEventListener('click', e => { if (e.target === d) d === dlg ? closeProduct() : d.close(); }); d.addEventListener('cancel', e => { if (d === dlg) { e.preventDefault(); closeProduct(); } }); d.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) document.body.append($('#toast')); }); }
  addEventListener('popstate', () => { const s = new URLSearchParams(location.search).get('p'); if (s && bySlug(s)) openProduct(s, { push: false }); else if (dlg.open) dlg.close(); });
  addEventListener('storage', e => { if (e.key === 'kt-cart') { lines = read('kt-cart', []); cleanCart(); drawCart(); drawFab(); } });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(theme())); addEventListener('offline', () => toast(ui(c.lang).offline)); setInterval(() => music?.tick(), 60000);
}

async function start() {
  const inline = $('#store-data'); let text;
  try { text = inline ? inline.textContent : await fetch(`${c.root}store.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }); c.data = JSON.parse(text); } catch (e) { console.error('store.json:', e); toast(ui(c.lang).loadError); return; }
  index = searchIndex(c.data); if (filter.cat !== 'all' && !c.data.categories.some(x => x.id === filter.cat)) filter.cat = 'all';
  const lang = pickLanguage(), built = html.lang, stale = hash(text.trim()) !== html.dataset.hash;
  c.lang = lang; if (lang !== built || stale || filter.q || filter.cat !== 'all' || filter.sort !== 'featured') paint();
  if (pageSlug) watchStage($('.page-product')); lines = read('kt-cart', []); if (!Array.isArray(lines)) lines = [];
  if (c.data.music) music = createMusic(c.data, c.root, drawPlayer); cleanCart(); refresh(); listen();
  const p = params.get('p'); if (p && bySlug(p) && p !== pageSlug) openProduct(p, { push: false }); html.dataset.ready = '1';
  if (c.pages && 'serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register(`${c.root}sw.js`).catch(() => {});
}
start();
