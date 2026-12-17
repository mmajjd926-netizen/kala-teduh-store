// Pure logic: no DOM here, so the browser, the build script and the tests all use the same code.
import { UI } from './i18n.js';

export const ui = lang => UI[lang] || UI.en;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Text in the visitor's language. Falls back to the store's default language, then to whatever exists. */
export function tr(field, lang, data) {
  if (field == null) return '';
  if (typeof field !== 'object' || Array.isArray(field)) return field;
  return field[lang] ?? field[data?.store?.defaultLanguage] ?? Object.values(field)[0] ?? '';
}

export const money = (n, data, lang) => new Intl.NumberFormat(ui(lang).locale, { style: 'currency', currency: data.store.currency, maximumFractionDigits: ['IDR', 'KRW', 'JPY', 'VND'].includes(data.store.currency) ? 0 : 2, currencyDisplay: 'narrowSymbol' }).format(n).replace(/\u00a0/g, ' ');

/** FNV-1a. Tells the page whether store.json changed since the last build. */
export function hash(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); }

// ---------- options, prices ----------
export const optionName = (o, lang, data) => o.type === 'color' ? ui(lang).color : tr(o.name, lang, data);
export const choiceId = c => typeof c === 'string' ? c : c.id;
export const choiceName = (o, c, lang, data) => o.type === 'color' ? tr(data.colors[choiceId(c)]?.name, lang, data) || choiceId(c) : tr(c.label ?? c.id, lang, data);
export const isSoldOut = c => typeof c === 'object' && !!c.soldOut;
export const defaultPick = p => (p.options || []).map(o => choiceId(o.choices.find(c => !isSoldOut(c)) ?? o.choices[0]));
export const basePrice = p => p.salePrice ?? p.price;
export const extra = (p, pick) => (p.options || []).reduce((s, o, i) => s + (o.choices.find(c => choiceId(c) === pick[i])?.priceAdd || 0), 0);
export const unitPrice = (p, pick) => basePrice(p) + extra(p, pick);
export const hasPriceRange = p => (p.options || []).some(o => o.choices.some(c => c.priceAdd));
export const pickLabel = (p, pick, lang, data) => (p.options || []).map((o, i) => { const c = o.choices.find(c => choiceId(c) === pick[i]); return c ? choiceName(o, c, lang, data) : ''; }).filter(Boolean).join(', ');
export const validPick = (p, pick) => Array.isArray(pick) && pick.length === (p.options || []).length && p.options.every((o, i) => o.choices.some(c => choiceId(c) === pick[i] && !isSoldOut(c)));
/** The photo for the chosen colour, or the first photo. */
export function photoFor(p, pick = defaultPick(p)) {
  const i = (p.options || []).findIndex(o => o.type === 'color');
  return (i >= 0 && p.images?.[pick[i]]) || Object.values(p.images || {})[0] || p.gallery?.[0] || '';
}
export const photosOf = (p, pick) => [photoFor(p, pick), ...(p.gallery || [])].filter((x, i, a) => x && a.indexOf(x) === i);

// ---------- search ----------
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC');
const initials = s => [...s].map(c => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? CHO[Math.floor(k / 588)] : c; }).join('');
/** True when a and b differ by at most one typed letter (swap counts as one). */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let x = a.length - 1, y = b.length - 1; while (x >= i && y >= i && a[x] === b[y]) { x--; y--; }
  return (x - i <= 0 && y - i <= 0) || (x - i === 1 && y - i === 1 && a[i] === b[y] && a[x] === b[i]);
}
export function searchIndex(data) {
  return new Map(data.products.map(p => {
    const all = f => f == null ? [] : typeof f === 'string' ? [f] : Object.values(f).flat();
    const cat = data.categories.find(c => c.id === p.category);
    const strong = norm([...all(p.name), ...all(cat?.name), p.keywords || '', ...(p.options || []).flatMap(o => o.choices.flatMap(c => o.type === 'color' ? all(data.colors[choiceId(c)]?.name) : all(c.label)))].join(' '));
    return [p.slug, { strong, words: strong.split(/[\s,&·]+/).filter(Boolean), weak: norm(all(p.description).join(' ')), cho: initials(strong) }];
  }));
}
export function matches(entry, q) {
  return norm(q).split(/\s+/).filter(Boolean).every(w =>
    entry.strong.includes(w) || (w.length > 2 && entry.weak.includes(w)) ||
    (/^[ㄱ-ㅎ]{2,}$/.test(w) && entry.cho.includes(w)) ||
    (w.length > 3 && entry.words.some(x => near(w, x) || near(w, x.slice(0, w.length)))));
}
export function query(data, index, { cat = 'all', q = '', sort = 'featured' }) {
  const list = data.products.filter(p => (cat === 'all' || p.category === cat) && matches(index.get(p.slug), q));
  if (sort === 'low') list.sort((a, b) => basePrice(a) - basePrice(b));
  if (sort === 'high') list.sort((a, b) => basePrice(b) - basePrice(a));
  if (sort === 'new') list.sort((a, b) => String(b.added || '').localeCompare(String(a.added || '')));
  return list;
}

// ---------- order ----------
export const lineKey = l => [l.slug, ...l.pick].join('|');
export const cartTotal = (lines, data) => lines.reduce((s, l) => s + unitPrice(data.products.find(p => p.slug === l.slug), l.pick) * l.qty, 0);
export function orderMessage({ lines, who = {}, ref }, data, lang) {
  const m = ui(lang).msg, name = tr(data.store.name, lang, data), clean = s => String(s || '').replace(/\s+/g, ' ').trim();
  const out = [m.hello(name), ''];
  lines.forEach((l, i) => {
    const p = data.products.find(p => p.slug === l.slug), u = unitPrice(p, l.pick), v = pickLabel(p, l.pick, lang, data);
    out.push(`${i + 1}. *${tr(p.name, lang, data)}*${v ? ` (${v})` : ''}`, `   ${l.qty} × ${money(u, data, lang)} = ${money(u * l.qty, data, lang)}`);
  });
  out.push('', `*${m.total}: ${money(cartTotal(lines, data), data, lang)}*`, `(${m.ship})`);
  const extraLines = [[m.name, who.name], [m.city, who.city], [m.note, who.note]].filter(([, v]) => clean(v)).map(([k, v]) => `${k}: ${clean(v)}`);
  if (extraLines.length) out.push('', ...extraLines);
  if (ref) out.push('', `${m.ref}: ${ref}`);
  return out.join('\n');
}
/** With no number set, WhatsApp lets the sender choose a contact. */
export const whatsappLink = (number, text) => `https://wa.me/${String(number || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

// ---------- music schedule ----------
export function isDay(data, now = new Date()) {
  const min = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
  const t = now.getHours() * 60 + now.getMinutes(), a = min(data.music?.dayStartsAt ?? '06:00'), b = min(data.music?.nightStartsAt ?? '18:00');
  return a <= b ? t >= a && t < b : t >= a || t < b;
}
