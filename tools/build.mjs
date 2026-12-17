#!/usr/bin/env node
// node tools/build.mjs          checks store.json, then writes the pre-rendered pages
// node tools/build.mjs --check  only checks
// No packages to install. Needs Node 20 or newer.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
const site = join(dirname(fileURLToPath(import.meta.url)), '..', 'site'), at = (...p) => join(site, ...p), read = f => readFileSync(at(f), 'utf8');
const { tr, esc, hash, basePrice, unitPrice, choiceId, photosOf, photoFor, defaultPick, isSoldOut } = await import('../site/js/core.js');
const { header, home, footer, product, pageHref } = await import('../site/js/render.js'), { validate } = await import('../site/js/validate.js');

const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : [relative(site, join(d, e.name)).replaceAll('\\', '/')]);
let data; const raw = read('store.json');
try { data = JSON.parse(raw); } catch (e) { const at = +(/position (\d+)/.exec(e.message)?.[1] ?? NaN), line = raw.slice(0, at).split('\n').length; console.error(`✗ store.json cannot be read${at ? ` (near line ${line})` : ''}. Usually a missing comma or quote.\n  ${e.message}`); process.exit(1); }
const { errors, warnings } = validate(data, new Set(walk(site))); warnings.forEach(w => console.log('! ' + w)); errors.forEach(e => console.error('✗ ' + e));
if (errors.length) { console.error(`\n${errors.length} problem(s) to fix. Nothing was changed.`); process.exit(1); }
if (process.argv.includes('--check')) { console.log('✓ store.json is fine.'); process.exit(0); }

const S = data.store, def = S.defaultLanguage, base = S.siteUrl || '', slugs = data.products.map(p => p.slug), tag = hash(raw.trim());
const dirOf = (lang, slug) => `${lang === def ? '' : lang + '/'}${slug ? `p/${slug}/` : ''}`, imgFile = (n, w = 820) => /\.[a-z0-9]{3,4}$/i.test(n) ? n : `${n}-${w}.webp`;
const og = { id: 'id_ID', en: 'en_US', ko: 'ko_KR' }, json = o => JSON.stringify(o).replace(/</g, '\\u003c');

function productLd(p, lang) {
  const url = base + dirOf(lang, p.slug), avail = `https://schema.org/${p.inStock === false ? 'OutOfStock' : 'InStock'}`, color = (p.options || []).findIndex(o => o.type === 'color');
  const prices = (p.options || []).reduce((acc, o) => acc.flatMap(a => o.choices.filter(c => !isSoldOut(c)).map(c => a + (c.priceAdd || 0))), [basePrice(p)]), lo = Math.min(...prices), hi = Math.max(...prices);
  return { '@type': 'Product', '@id': `${url}#product`, name: tr(p.name, lang, data), description: tr(p.description, lang, data), image: photosOf(p, defaultPick(p)).map(n => `${base}assets/img/${imgFile(n)}`), sku: p.slug, url, brand: { '@type': 'Brand', name: tr(S.name, lang, data) }, category: tr(data.categories.find(c => c.id === p.category)?.name, lang, data), ...(color >= 0 ? { color: p.options[color].choices.map(c => tr(data.colors[choiceId(c)].name, lang, data)).join(', ') } : {}),
    offers: lo === hi ? { '@type': 'Offer', price: lo, priceCurrency: S.currency, availability: avail, url } : { '@type': 'AggregateOffer', lowPrice: lo, highPrice: hi, offerCount: prices.length, priceCurrency: S.currency, availability: avail, url } };
}
function ld(lang, p) {
  const k = data.contact || {}, home = base + dirOf(lang), name = tr(S.name, lang, data);
  const shop = { '@type': 'Store', '@id': `${base}#store`, name, description: tr(S.description, lang, data), url: home, image: `${base}assets/img/share.jpg`, currenciesAccepted: S.currency, ...(k.email ? { email: k.email } : {}), ...(k.whatsapp ? { telephone: `+${k.whatsapp}` } : {}), ...(k.address ? { address: tr(k.address, lang, data) } : {}) };
  return { '@context': 'https://schema.org', '@graph': p ? [productLd(p, lang), { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name, item: home }, { '@type': 'ListItem', position: 2, name: tr(p.name, lang, data), item: base + dirOf(lang, p.slug) }] }] : [shop, { '@type': 'WebSite', '@id': `${base}#site`, url: base, name, inLanguage: S.languages }, { '@type': 'ItemList', itemListElement: data.products.map((x, i) => ({ '@type': 'ListItem', position: i + 1, url: base + dirOf(lang, x.slug), name: tr(x.name, lang, data) })) }] };
}
function shell({ lang, slug = '', offline = false }) {
  const p = data.products.find(x => x.slug === slug), root = offline ? '' : '../'.repeat(dirOf(lang, slug).split('/').length - 1), c = { data, lang, root, pages: offline ? null : slugs }, name = tr(S.name, lang, data);
  const title = p ? `${tr(p.name, lang, data)} – ${name}` : `${name} – ${tr(S.tagline, lang, data)}`, desc = p ? tr(p.description, lang, data) : tr(S.description, lang, data), url = base + dirOf(lang, slug), share = p ? `share-${slug}.jpg` : 'share.jpg', img = base + 'assets/img/' + (existsSync(at('assets/img', share)) ? share : p ? imgFile(photoFor(p)) : 'share.jpg');
  const body = p ? `<section class="page-product">${product(c, p, { page: true })}</section>${home(c).replace(/<section class="hero"[\s\S]*?<\/section>/, '')}` : home(c), css = read('css/store.css');
  return `<!doctype html>
<html lang="${lang}" data-root="${root}"${offline ? '' : ` data-pages="${slugs.join(' ')}"`} data-hash="${tag}"${p ? ` data-product="${slug}"` : ''}${lang !== def ? ' data-lang-page="1"' : ''}>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<script>${offline ? '' : `if(location.protocol==='file:')location.replace('${root}open-offline.html'+location.search);`}try{var t=localStorage.getItem('kt-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#f2f5f2">
${offline ? '<meta name="robots" content="noindex">' : `${base ? `<link rel="canonical" href="${url}">
${S.languages.map(l => `<link rel="alternate" hreflang="${l}" href="${base + dirOf(l, slug)}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${base + dirOf(def, slug)}">` : ''}
<meta property="og:type" content="${p ? 'product' : 'website'}"><meta property="og:site_name" content="${esc(name)}"><meta property="og:title" content="${esc(p ? tr(p.name, lang, data) : title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:locale" content="${og[lang] || lang}">${S.languages.filter(l => l !== lang).map(l => `<meta property="og:locale:alternate" content="${og[l] || l}">`).join('')}${p ? `<meta property="product:price:amount" content="${basePrice(p)}"><meta property="product:price:currency" content="${S.currency}">` : ''}<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${json(ld(lang, p))}</script>
<link rel="manifest" href="${root}manifest.webmanifest">`}
<link rel="icon" href="${root}icons/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${root}icons/icon-192.png">
${offline ? `<style>${css.replace('../assets/fonts/familjen-grotesk-latin.woff2', `data:font/woff2;base64,${readFileSync(at('assets/fonts/familjen-grotesk-latin.woff2')).toString('base64')}`)}</style>` : `<link rel="preload" href="${root}assets/fonts/familjen-grotesk-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}css/store.css">
<link rel="preload" href="${root}store.json" as="fetch" crossorigin>${['app', 'core', 'i18n', 'render', 'fx', 'music'].map(m => `<link rel="modulepreload" href="${root}js/${m}.js">`).join('')}
<script type="module" src="${root}js/app.js"></script>`}
</head>
<body><div id="head">${header(c)}</div>
<main id="main">${body}</main><div id="foot">${footer(c)}</div>
<button type="button" id="fab" class="btn primary" data-act="cart"></button><section id="player" hidden></section>
<dialog id="product"><button type="button" class="icon-btn x" data-act="close" aria-label="×"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button><div id="product-body"></div></dialog>
<dialog id="cart" aria-labelledby="cart-h"><div id="cart-body"></div></dialog><div id="toast" role="status"></div>${offline ? `
<script type="application/json" id="store-data">${raw.trim().replace(/</g, '\\u003c')}</script><script>${bundle()}</script>` : ''}
</body></html>
`;
}
/** Joins the modules into one plain script, because browsers refuse module files opened by double-click. */
function bundle() {
  return ['i18n', 'core', 'fx', 'music', 'render', 'app'].map(m => {
    const names = []; const src = read(`js/${m}.js`).replace(/^import (\{[^}]+\}) from '\.\/(\w+)\.js';$/gm, (_, n, f) => `const ${n.replace(/ as /g, ': ')} = M_${f};`).replace(/^export ((?:async )?function|const) (\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; });
    return `const M_${m} = (() => {\n${src}\nreturn { ${names.join(', ')} };\n})();`;
  }).join('\n').replace(/<\/script/gi, '<\\/script');
}

for (const d of ['p', ...S.languages]) rmSync(at(d), { recursive: true, force: true });
let n = 0; const out = (f, s) => { mkdirSync(dirname(at(f)), { recursive: true }); writeFileSync(at(f), s); n++; };
for (const lang of S.languages) for (const slug of ['', ...slugs]) out(`${dirOf(lang, slug)}index.html`, shell({ lang, slug }));
out('open-offline.html', shell({ lang: def, offline: true }));
out('manifest.webmanifest', JSON.stringify({ name: tr(S.name, def, data), short_name: tr(S.name, def, data), description: tr(S.description, def, data), lang: def, start_url: './', scope: './', display: 'standalone', background_color: '#f2f5f2', theme_color: '#f2f5f2', icons: [192, 512].map(s => ({ src: `icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose: 'any' })).concat({ src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }) }, null, 1));
if (base) { const today = new Date().toISOString().slice(0, 10); out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${S.languages.flatMap(l => ['', ...slugs].map(s => `<url><loc>${base + dirOf(l, s)}</loc><lastmod>${today}</lastmod>${S.languages.map(a => `<xhtml:link rel="alternate" hreflang="${a}" href="${base + dirOf(a, s)}"/>`).join('')}</url>`)).join('\n')}\n</urlset>\n`); out('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${base}sitemap.xml\n`); }
const shellFiles = ['./', 'css/store.css', 'store.json', 'manifest.webmanifest', 'icons/icon.svg', 'assets/fonts/familjen-grotesk-latin.woff2', ...['app', 'core', 'i18n', 'render', 'fx', 'music'].map(m => `js/${m}.js`)];
const cards = data.products.flatMap(p => [...new Set([...Object.values(p.images || {}), ...(p.gallery || [])])].map(i => `assets/img/${imgFile(i, 480)}`)), ver = createHash('sha256'); for (const f of shellFiles.slice(1)) ver.update(readFileSync(at(f)));
out('sw.js', readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'sw.template.js'), 'utf8').replace('__VERSION__', ver.digest('hex').slice(0, 10)).replace('__SHELL__', JSON.stringify(shellFiles)).replace('__PHOTOS__', JSON.stringify([...new Set(cards)])));
console.log(`✓ ${n} files written: ${S.languages.length} languages × ${slugs.length + 1} pages, offline page, sitemap, manifest, service worker.`);
