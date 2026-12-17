// Checks store.json and explains problems in plain words. Used by the build script and by editor.html.
export function validate(d, files = null) {
  const err = [], warn = [], langs = d?.store?.languages || [];
  const E = (w, m) => err.push(`${w}: ${m}`), W = (w, m) => warn.push(`${w}: ${m}`);
  if (!d?.store) return { errors: ['store: this section is missing'], warnings: [] };
  const text = (where, f) => { if (f == null || f === '') return E(where, 'is empty'); if (typeof f === 'object') for (const l of langs) if (!f[l]?.length) W(where, `has no "${l}" translation, so the default language is shown`); };
  const image = (where, n) => { if (!n) return E(where, 'no photo is set'); if (files) { const need = /\.[a-z0-9]{3,4}$/i.test(n) ? [n] : [`${n}-480.webp`, `${n}-820.webp`]; for (const f of need) if (!files.has(`assets/img/${f}`)) E(where, `photo file assets/img/${f} was not found`); } };
  const price = (where, n) => { if (typeof n !== 'number' || !(n >= 0)) E(where, `the price must be a plain number such as 145000, not ${JSON.stringify(n)}`); };
  text('store → name', d.store.name); if (!langs.length) E('store → languages', 'list at least one language'); if (!langs.includes(d.store.defaultLanguage)) E('store → defaultLanguage', `"${d.store.defaultLanguage}" is not in the languages list`);
  try { new Intl.NumberFormat('en', { style: 'currency', currency: d.store.currency }); } catch { E('store → currency', `"${d.store.currency}" is not a currency code (examples: IDR, KRW, USD)`); }
  if (d.store.siteUrl && !/^https?:\/\/.+\/$/.test(d.store.siteUrl)) E('store → siteUrl', 'must start with https:// and end with /'); if (!d.store.siteUrl) W('store → siteUrl', 'is empty, so link previews and the sitemap will not work');
  const num = String(d.contact?.whatsapp || ''); if (!num) W('contact → whatsapp', 'is empty: customers will have to choose the contact themselves'); else if (!/^[1-9]\d{7,14}$/.test(num)) E('contact → whatsapp', `"${num}" must be digits only, starting with the country code (62812… not 0812…)`);
  const cats = new Set((d.categories || []).map(c => c.id)), seen = new Set(); for (const c of d.categories || []) { text(`category ${c.id}`, c.name); image(`category ${c.id}`, c.image); }
  if (!d.products?.length) E('products', 'add at least one product');
  for (const p of d.products || []) {
    const w = `product "${p.slug}"`; if (!/^[a-z0-9-]+$/.test(p.slug || '')) E(w, 'the slug may only use a–z, 0–9 and -'); if (seen.has(p.slug)) E(w, 'this slug is used twice'); seen.add(p.slug);
    text(`${w} → name`, p.name); text(`${w} → description`, p.description); price(`${w} → price`, p.price); if (p.salePrice != null) { price(`${w} → salePrice`, p.salePrice); if (p.salePrice >= p.price) E(`${w} → salePrice`, 'must be lower than the normal price'); }
    if (!cats.has(p.category)) E(`${w} → category`, `"${p.category}" does not exist`); if ((p.badges || []).includes('promo') && p.salePrice == null) W(w, 'has the promo badge but no salePrice, so the badge is hidden'); if (p.added && !/^\d{4}-\d\d-\d\d$/.test(p.added)) E(`${w} → added`, 'write the date as 2026-12-31');
    for (const o of p.options || []) { if (!o.choices?.length) { E(w, 'an option has no choices'); continue; } if (o.type !== 'color') text(`${w} → option name`, o.name); const ids = o.choices.map(c => typeof c === 'string' ? c : c.id); if (new Set(ids).size < ids.length) E(w, 'an option lists the same choice twice'); for (const c of ids) { if (!c || /\|/.test(c)) E(w, 'every choice needs an id without the | sign'); if (o.type === 'color' && !d.colors?.[c]) E(w, `colour "${c}" is not in the colors list`); if (o.type === 'color' && !p.images?.[c]) W(w, `colour "${c}" has no photo of its own`); } if (o.choices.every(c => c.soldOut)) E(w, 'every choice is sold out: set "inStock": false instead'); }
    for (const n of [...Object.values(p.images || {}), ...(p.gallery || [])]) image(w, n); if (!Object.keys(p.images || {}).length && !p.gallery?.length) E(w, 'no photo is set');
  }
  for (const s of d.shelves || []) if (Array.isArray(s.show)) for (const x of s.show) if (!seen.has(x)) E('shelves', `product "${x}" does not exist`);
  for (const t of [...(d.music?.day || []), ...(d.music?.night || [])]) if (files && !files.has(`assets/music/${t.file}`)) E('music', `file assets/music/${t.file} was not found`);
  return { errors: err, warnings: warn };
}
