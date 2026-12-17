// HTML templates as plain functions. tools/build.mjs runs them to pre-render pages; the browser runs the same ones.
// ctx = { data, lang, root, pages }   root: path back to the site folder   pages: slugs that have their own pre-rendered page
import { ui, esc, tr, money, optionName, choiceId, choiceName, isSoldOut, defaultPick, basePrice, unitPrice, hasPriceRange, pickLabel, photoFor, photosOf, query, searchIndex, lineKey, cartTotal } from './core.js';

const I = {
  cart: '<path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.200a1 1 0 0 1-1-.8L5 8Z"/><path d="M9 10V7a3 3 0 0 1 6 0v3"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.600-4.600"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  auto: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>', dark: '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500Z"/>',
  music: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>', play: '<path d="M8 5.500v13l10-6.500-10-6.500Z" fill="currentColor"/>', pause: '<path d="M8 6v12M16 6v12" stroke-width="3"/>', skip: '<path d="M6 6v12l9-6-9-6Z" fill="currentColor"/><path d="M18 6v12"/>',
  share: '<path d="M12 15V4M8 7.500 12 4l4 3.500M6 12v7h12v-7"/>', left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>', chat: '<path d="M5 18.500 4 21l3.500-1A9 9 0 1 0 5 18.500Z"/><path d="M8.500 11h7M8.500 14h4.500"/>', trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>',
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

export const pageHref = (c, slug = '', lang = c.lang) => {
  const dir = lang === c.data.store.defaultLanguage ? '' : `${lang}/`;
  if (!c.pages) return slug ? `?p=${encodeURIComponent(slug)}` : `?lang=${lang}`;
  if (slug && !c.pages.includes(slug)) return `${c.root}${dir}?p=${encodeURIComponent(slug)}`;
  return `${c.root}${dir}${slug ? `p/${slug}/` : ''}` || './';
};

/** "name" means name-480.webp + name-820.webp in assets/img. "name.jpg" means exactly that file. */
export function img(c, name, { alt = '', sizes = '(min-width:900px) 25vw, 50vw', eager = false, cls = '' } = {}) {
  const base = `${c.root}assets/img/${name}`, plain = /\.[a-z0-9]{3,4}$/i.test(name);
  return `<img ${plain ? `src="${esc(base)}"` : `src="${esc(base)}-480.webp" srcset="${esc(base)}-480.webp 480w, ${esc(base)}-820.webp 820w" sizes="${sizes}"`} width="820" height="820" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

const btn = (cls, attrs, html) => `<button type="button" class="btn ${cls}" ${attrs}><span>${html}</span></button>`;
const iconBtn = (name, label, attrs = '', cls = '') => `<button type="button" class="icon-btn ${cls}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(name)}</button>`;

export function priceHtml(c, p, pick, { range = false } = {}) {
  const u = ui(c.lang), now = pick ? unitPrice(p, pick) : basePrice(p), off = p.salePrice != null && p.salePrice < p.price;
  return `<p class="price">${range && hasPriceRange(p) ? `<span class="from">${u.from}</span> ` : ''}${off ? `<span class="vh">${u.now}:</span>` : ''}<strong>${money(now, c.data, c.lang)}</strong>${off ? ` <span class="vh">${u.was}:</span><s>${money(now + p.price - p.salePrice, c.data, c.lang)}</s>` : ''}</p>`;
}
const badges = (c, p) => {
  const u = ui(c.lang), out = p.inStock === false ? ['soldout'] : (p.badges || []).filter(b => b !== 'promo' || p.salePrice != null);
  return out.length ? `<p class="badges">${out.map(b => `<span class="badge b-${esc(b)}">${b === 'soldout' ? u.soldOut : esc(u.badge[b] || b)}</span>`).join('')}</p>` : '';
};

export function card(c, p, { rail = false, eager = false } = {}) {
  const u = ui(c.lang), name = tr(p.name, c.lang, c.data), pick = defaultPick(p), sold = p.inStock === false;
  const color = (p.options || []).find(o => o.type === 'color');
  return `<article class="card" data-slug="${esc(p.slug)}" data-pick="${esc(pick.join('|'))}"${rail ? '' : ` style="view-transition-name:c-${esc(p.slug)}"`}>
<a class="card-link" href="${esc(pageHref(c, p.slug))}" data-act="open" data-slug="${esc(p.slug)}"><span class="pic">${img(c, photoFor(p), { eager, sizes: rail ? '(min-width:900px) 320px, 70vw' : undefined })}</span><h3>${esc(name)}</h3></a>
${badges(c, p)}${priceHtml(c, p, null, { range: true })}
<div class="card-foot">${color && color.choices.length > 1 ? `<div class="dots" role="group" aria-label="${u.color}">${color.choices.map(x => `<button type="button" class="dot" data-act="dot" data-color="${esc(choiceId(x))}" aria-pressed="${pick.includes(choiceId(x))}" aria-label="${esc(choiceName(color, x, c.lang, c.data))}" title="${esc(choiceName(color, x, c.lang, c.data))}" style="--sw:${esc(c.data.colors[choiceId(x)]?.swatch || '#888')}"></button>`).join('')}</div>` : '<span></span>'}
<button type="button" class="btn add" data-act="quick" aria-label="${esc(sold ? `${name}: ${u.soldOut}` : u.quickAdd(name))}"${sold ? ' disabled' : ''}><span>${sold ? u.soldOut : icon('plus') + u.addShort}</span></button></div>
</article>`;
}

/** Product view: used inside the pop-up and as the main content of p/<slug>/ pages. */
export function product(c, p, { pick = defaultPick(p), photo = 0, page = false } = {}) {
  const u = ui(c.lang), name = tr(p.name, c.lang, c.data), photos = photosOf(p, pick), [H, h] = page ? ['h1', 'h2'] : ['h2', 'h3'], sold = p.inStock === false;
  const cat = c.data.categories.find(x => x.id === p.category), related = c.data.products.filter(x => x.slug !== p.slug && x.category !== p.category && x.inStock !== false).sort((a, b) => (b.badges?.length || 0) - (a.badges?.length || 0)).slice(0, 3);
  return `<div class="pv" data-product="${esc(p.slug)}" data-pick="${esc(pick.join('|'))}">
<div class="gallery" role="group" aria-label="${u.gallery}"><div class="stage" tabindex="0" role="group" aria-roledescription="carousel" aria-label="${esc(name)}">
${photos.map((f, i) => `<div class="slide" data-i="${i}" role="group" aria-label="${u.photo(i + 1, photos.length)}">${img(c, f, { alt: i === photo ? `${name}${i === 0 ? `, ${pickLabel(p, pick, c.lang, c.data)}` : ''}` : name, sizes: '(min-width:900px) 50vw, 100vw', eager: page && i === 0 })}</div>`).join('')}</div>
${photos.length > 1 ? `<div class="thumbs">${iconBtn('left', u.prev, 'data-act="prev"')}${photos.map((f, i) => `<button type="button" class="thumb" data-act="thumb" data-i="${i}" aria-label="${u.photo(i + 1, photos.length)}" aria-current="${i === photo}">${img(c, f, { sizes: '72px' })}</button>`).join('')}${iconBtn('right', u.next, 'data-act="next"')}</div>` : ''}</div>
<div class="info">${cat ? `<p class="crumb">${page ? `<a href="${esc(pageHref(c))}">${esc(tr(c.data.store.name, c.lang, c.data))}</a> / ` : ''}${esc(tr(cat.name, c.lang, c.data))}</p>` : ''}
<${H} id="pv-title-${page ? 'page' : 'dialog'}">${esc(name)}</${H}>${badges(c, p)}<div class="pv-price" aria-live="polite">${priceHtml(c, p, pick)}</div>
<p class="desc">${esc(tr(p.description, c.lang, c.data))}</p>
<form class="opts" data-act-form="add">${(p.options || []).map((o, i) => `<fieldset><legend>${esc(optionName(o, c.lang, c.data))}: <b>${esc(choiceName(o, o.choices.find(x => choiceId(x) === pick[i]), c.lang, c.data))}</b></legend><div class="choices ${o.type === 'color' ? 'colors' : ''}">${o.choices.map(x => { const id = choiceId(x), n = choiceName(o, x, c.lang, c.data); return `<label class="choice"${o.type === 'color' ? ` style="--sw:${esc(c.data.colors[id]?.swatch || '#888')}"` : ''}><input type="radio" name="${page ? 'p' : 'd'}o${i}" data-opt="${i}" value="${esc(id)}"${id === pick[i] ? ' checked' : ''}${isSoldOut(x) ? ' disabled' : ''}><span>${esc(n)}${x.priceAdd ? ` <small>+${money(x.priceAdd, c.data, c.lang)}</small>` : ''}</span></label>`; }).join('')}</div></fieldset>`).join('')}
<div class="buy">${stepper(c, 1, 'pv')}<button type="submit" class="btn primary"${sold ? ' disabled' : ''}><span>${icon('cart')}${sold ? u.soldOut : u.add}</span></button>${iconBtn('share', u.share, 'data-act="share"', 'boxed')}</div></form>
${p.details ? `<${h} class="dt">${u.details}</${h}><ul class="details">${[].concat(tr(p.details, c.lang, c.data) || []).map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</div>
${related.length ? `<section class="related"><${h}>${u.related}</${h}><ul>${related.map(r => `<li><a href="${esc(pageHref(c, r.slug))}" data-act="open" data-slug="${esc(r.slug)}">${img(c, photoFor(r), { sizes: '96px' })}<span>${esc(tr(r.name, c.lang, c.data))}<small>${money(basePrice(r), c.data, c.lang)}</small></span></a></li>`).join('')}</ul></section>` : ''}</div>`;
}
export const stepper = (c, n, where, label = '') => { const u = ui(c.lang); return `<div class="stepper" role="group" aria-label="${esc(u.qty + (label ? `: ${label}` : ''))}"><button type="button" data-act="${where}-less" aria-label="${u.less}">${icon('minus')}</button><output aria-live="polite">${n}</output><button type="button" data-act="${where}-more" aria-label="${u.more}">${icon('plus')}</button></div>`; };

export function results(c, f, index = searchIndex(c.data)) {
  const u = ui(c.lang), list = query(c.data, index, f);
  return { count: u.results(list.length), html: list.length ? list.map(p => card(c, p)).join('') : `<div class="empty"><h3>${u.emptyTitle}</h3><p>${esc(u.emptyText(f.q))}</p>${btn('primary', 'data-act="reset"', u.reset)}</div>` };
}

export function header(c) {
  const u = ui(c.lang), langs = c.data.store.languages;
  return `<a class="skip" href="#catalog">${u.skip}</a>
<p class="demo-note"${c.data.store.demo ? '' : ' hidden'}>${u.demo}</p>
<header class="top"><a class="brand" href="${esc(pageHref(c))}" data-act="home">${esc(tr(c.data.store.name, c.lang, c.data))}</a>
<nav aria-label="${u.menu}"><a href="#catalog">${u.catalog}</a><a href="#how">${u.howLink}</a><a href="#contact">${u.contact}</a></nav>
<div class="tools"><div class="langs" role="group" aria-label="${u.language}">${langs.map(l => `<a href="${esc(pageHref(c, '', l))}" hreflang="${l}" lang="${l}" data-act="lang" data-lang="${l}"${l === c.lang ? ' aria-current="true"' : ''} aria-label="${esc(l === 'ko' ? ui(l).langName : `${l.toUpperCase()}: ${ui(l).langName}`)}">${l === 'ko' ? '한' : l.toUpperCase()}</a>`).join('')}</div>
${iconBtn('auto', u.theme, 'data-act="theme"', 'theme')}${c.data.music ? iconBtn('music', u.music, 'data-act="music" aria-expanded="false" aria-controls="player"', 'music') : ''}${iconBtn('cart', u.cart, 'data-act="cart"', 'cart-top')}</div></header>`;
}

export function home(c, f = {}) {
  const d = c.data, u = ui(c.lang), T = x => esc(tr(x, c.lang, d)), hero = n => `${c.root}assets/img/${n}`;
  const src = (n, s, tall) => `<source data-scheme="${s}" ${tall ? 'data-tall' : ''} media="${[s === 'dark' ? '(prefers-color-scheme:dark)' : '', tall ? '(max-width:760px)' : ''].filter(Boolean).join(' and ') || 'all'}" srcset="${tall ? `${hero(n)}-tall-640.webp 640w, ${hero(n)}-tall-1080.webp 1080w` : `${hero(n)}-wide-1280.webp 1280w, ${hero(n)}-wide-1920.webp 1920w`}" sizes="100vw">`;
  const r = results(c, f), shelf = s => Array.isArray(s.show) ? s.show.map(x => d.products.find(p => p.slug === x)).filter(Boolean) : d.products.filter(p => p.inStock !== false && (s.show === 'promo' ? p.salePrice != null : (p.badges || []).includes(s.show)));
  return `<section class="hero" aria-labelledby="hero-h"><picture>${src(d.hero.imageNight, 'dark', true)}${src(d.hero.imageNight, 'dark')}${src(d.hero.imageDay, 'light', true)}<img src="${hero(d.hero.imageDay)}-wide-1280.webp" srcset="${hero(d.hero.imageDay)}-wide-1280.webp 1280w, ${hero(d.hero.imageDay)}-wide-1920.webp 1920w" sizes="100vw" width="1920" height="1080" alt="" fetchpriority="high"></picture>
<div class="hero-text"><h1 id="hero-h">${T(d.hero.title)}</h1><p>${T(d.hero.text)}</p><a class="btn primary" href="#catalog"><span>${u.shop}</span></a></div></section>
${d.store.announcement ? `<p class="announce">${T(d.store.announcement)}</p>` : ''}
<section class="cats" aria-labelledby="cats-h"><h2 id="cats-h">${u.categories}</h2><ul>${d.categories.map(x => `<li><a href="#catalog" data-act="cat" data-cat="${esc(x.id)}">${img(c, x.image, { sizes: '(min-width:900px) 25vw, 45vw' })}<span>${T(x.name)}</span></a></li>`).join('')}</ul></section>
${(d.shelves || []).map((s, i) => { const l = shelf(s); return l.length ? `<section class="shelf ${s.show === 'promo' ? 'promo' : ''}" aria-labelledby="sh-${i}"><h2 id="sh-${i}">${T(s.title)}</h2><div class="rail" tabindex="0" role="group" aria-labelledby="sh-${i}">${l.map(p => card(c, p, { rail: true })).join('')}</div></section>` : ''; }).join('')}
<section class="catalog" id="catalog" tabindex="-1" aria-labelledby="cat-h"><h2 id="cat-h">${u.catalog}</h2>
<div class="bar"><div class="field search">${icon('search')}<input id="q" type="search" autocomplete="off" enterkeyhint="search" spellcheck="false" aria-label="${u.search}" placeholder="${u.searchHint}" value="${esc(f.q || '')}"></div>
<div class="tabs" role="group" aria-label="${u.categories}">${[{ id: 'all', name: u.all }, ...d.categories].map(x => `<button type="button" data-act="tab" data-cat="${esc(x.id)}" aria-pressed="${x.id === (f.cat || 'all')}">${T(x.name)}</button>`).join('')}</div>
<label class="field sort"><span class="vh">${u.sort}</span><select id="sort">${[['featured', u.sortFeatured], ['new', u.sortNew], ['low', u.sortLow], ['high', u.sortHigh]].map(([v, l]) => `<option value="${v}"${v === (f.sort || 'featured') ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
<p class="count" id="count" role="status">${r.count}</p><div class="grid" id="grid">${r.html}</div></section>
<section class="how" id="how" aria-labelledby="how-h"><h2 id="how-h">${u.how}</h2><ol>${u.steps.map(([h, t]) => `<li><h3>${h}</h3><p>${t}</p></li>`).join('')}</ol></section>`;
}

export function footer(c) {
  const d = c.data, u = ui(c.lang), T = x => esc(tr(x, c.lang, d)), k = d.contact || {}, n = String(k.whatsapp || '').replace(/\D/g, '');
  return `<footer id="contact"><div><p class="brand">${T(d.store.name)}</p><p>${T(d.store.tagline)}</p></div>
<div><h2>${u.contact}</h2><ul><li><a href="https://wa.me/${n}" rel="noopener" target="_blank">${icon('chat')}WhatsApp${n ? ` +${n}` : ''}</a></li>${k.email ? `<li><a href="mailto:${esc(k.email)}">${esc(k.email)}</a></li>` : ''}${k.instagram ? `<li><a href="https://instagram.com/${esc(k.instagram.replace(/^@/, ''))}" rel="noopener" target="_blank">Instagram @${esc(k.instagram.replace(/^@/, ''))}</a></li>` : ''}</ul></div>
${k.address ? `<div><h2>${u.address}</h2><p>${T(k.address)}</p></div>` : ''}${k.hours ? `<div><h2>${u.hours}</h2><p>${T(k.hours)}</p></div>` : ''}
<div class="fine"><label class="switch"><input type="checkbox" id="snd"> ${u.sound}</label><p>${d.store.demo ? u.made : ''}</p></div></footer>`;
}

export function cart(c, lines, who = {}) {
  const u = ui(c.lang), d = c.data;
  const top = `<div class="sheet-head"><h2 id="cart-h">${u.cart}</h2>${iconBtn('close', u.close, 'data-act="close"')}</div>`;
  if (!lines.length) return `${top}<div class="empty"><h3>${u.cartEmpty}</h3><p>${u.cartEmptyText}</p>${btn('primary', 'data-act="close"', u.shop)}</div>`;
  return `${top}<ul class="lines">${lines.map(l => { const p = d.products.find(p => p.slug === l.slug), n = tr(p.name, c.lang, d), v = pickLabel(p, l.pick, c.lang, d); return `<li data-key="${esc(lineKey(l))}">${img(c, photoFor(p, l.pick), { sizes: '88px' })}<div><h3>${esc(n)}</h3><p>${esc(v)}</p>${stepper(c, l.qty, 'line', `${n} ${v}`)}</div><div class="line-end"><strong>${money(unitPrice(p, l.pick) * l.qty, d, c.lang)}</strong>${iconBtn('trash', `${u.remove}: ${n} ${v}`, 'data-act="remove"')}</div></li>`; }).join('')}</ul>
<div class="order"><div class="who">${[['name', u.yourName, 'name'], ['city', u.yourCity, 'address-level2']].map(([k, l, a]) => `<label>${l} <small>(${u.optional})</small><input data-who="${k}" autocomplete="${a}" maxlength="80" value="${esc(who[k] || '')}"></label>`).join('')}<label class="wide">${u.yourNote} <small>(${u.optional})</small><textarea data-who="note" rows="2" maxlength="400">${esc(who.note || '')}</textarea></label></div>
<details class="preview"><summary>${u.preview}</summary><pre id="msg"></pre></details></div>
<div class="pay"><p class="total"><span>${u.subtotal}</span><strong>${money(cartTotal(lines, d), d, c.lang)}</strong></p><p class="note">${u.shipNote}</p>${String(d.contact?.whatsapp || '').replace(/\D/g, '') ? '' : `<p class="note warn">${u.noNumber}</p>`}
<a class="btn primary wide" id="checkout" target="_blank" rel="noopener" href="https://wa.me/"><span>${icon('chat')}${u.checkout}</span></a><button type="button" class="link" data-act="clear">${u.clear}</button></div>`;
}

export function player(c, s) {
  const u = ui(c.lang);
  return `<p class="pl-list">${s.day ? u.day : u.night}</p><p class="pl-now" aria-live="polite"><span class="vh">${u.nowPlaying}: </span><strong>${esc(s.error ? u.musicError : s.track?.title || '')}</strong><small>${esc(s.track?.artist || '')}</small></p>
<div class="pl-ctl"><button type="button" class="btn primary round" data-act="play" aria-label="${s.playing ? u.pause : u.play}"><span>${icon(s.playing ? 'pause' : 'play')}</span></button>${iconBtn('skip', u.nextTrack, 'data-act="skip"', 'boxed')}<label><span class="vh">${u.volume}</span><input type="range" id="vol" min="0" max="1" step="0.05" value="${s.volume}"></label></div>`;
}
