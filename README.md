# Online store with WhatsApp checkout

A complete storefront for a small seller, in Indonesian, English and Korean. Customers browse, fill a cart and send the order as a ready-written WhatsApp message. There is no server, no database, no account and nothing to install.

**Live demo:** https://mmajjd926-netizen.github.io/kala-teduh-store/

![Desktop, light](docs/screenshots/desktop-light.png)

| Desktop, dark | Phone, light | Phone, dark |
|---|---|---|
| ![](docs/screenshots/desktop-dark.png) | ![](docs/screenshots/phone-light.png) | ![](docs/screenshots/phone-dark.png) |

More in [`docs/screenshots`](docs/screenshots): product view, cart, catalogue, Korean product page and the editor.

## Try it

- **Offline, no server:** double-click `site/index.html`.
- **As a website:** run `python3 -m http.server 8000 -d site`, then open http://localhost:8000. This also turns on the parts browsers only allow on a web address: installing the store as an app and using it offline.

## Make it yours

Everything you sell and say is in **one file: `site/store.json`**. There are two ways to change it.

1. **With the form.** Open `http://localhost:8000/editor.html` (or `/editor.html` on your site). Change products, prices, photos, colours, sizes, contacts and texts, then press *Save store.json*. It checks for mistakes first. It works only in your browser: nothing is uploaded, and there is no password.
2. **In a text editor.** The file is laid out to be read by a person, and editors such as VS Code show hints from `store.schema.json`.

Before you open for real:

| What | Where in `store.json` |
|---|---|
| Your WhatsApp number, digits only with country code: `6281234567890` | `contact` → `whatsapp` |
| Turn off the "demo store" notice | `store` → `demo`: `false` |
| Your web address, ending in `/` | `store` → `siteUrl` |
| Name, texts, email, address, opening hours | `store`, `hero`, `contact` |
| Products, categories, colours, shelves | `products`, `categories`, `colors`, `shelves` |
| Songs, and when day and night begin | `music` |

While the number is empty, the checkout still works: WhatsApp asks which contact to send the order to. The cart says so.

### A product, explained

```json
{
  "slug": "pagi",                     ← its web address: /p/pagi/
  "category": "drink",
  "name":        { "id": "Mug Pagi", "en": "Pagi Mug", "ko": "파기 머그" },
  "description": { "id": "…", "en": "…", "ko": "…" },
  "price": 145000,                    ← plain number, no dots
  "salePrice": 120000,                ← optional; shows the old price crossed out
  "badges": ["new", "bestseller", "promo"],
  "options": [
    { "type": "color", "choices": ["cobalt", "persimmon"] },
    { "name": { "id": "Ukuran", "en": "Size", "ko": "크기" },
      "choices": [ { "id": "250", "label": "250 ml" },
                   { "id": "350", "label": "350 ml", "priceAdd": 25000 } ] }
  ],
  "images": { "cobalt": "pagi-cobalt", "persimmon": "red-mug.jpg" },
  "inStock": true
}
```

(The arrows are notes for you. Leave them out of the real file.)

**Photos:** put the file in `site/assets/img` and write its full name, such as `red-mug.jpg`. A name without an ending, such as `pagi-cobalt`, means a pair of sizes made by `tools/images.py`: `pagi-cobalt-480.webp` and `pagi-cobalt-820.webp`.

**Best seller** is a label you choose. The store never invents sales numbers, ratings or reviews, and has no place for them.

### Refresh the pages for Google and link previews

Price and text changes show in the store as soon as `store.json` is replaced. Search engines and WhatsApp link previews read ready-made pages instead, so refresh those too when you have changed products:

```
node tools/build.mjs
```

It needs [Node.js](https://nodejs.org) 20 or newer and no packages. It checks `store.json` and explains any mistake in plain words, then writes one page per product per language. Run it as well after changing the languages, the web address, or anything you want in `open-offline.html`.

## Put it online

Upload the **contents of `site/`** to any static host: GitHub Pages, Netlify, Cloudflare Pages, or ordinary web hosting. It also works from a sub-folder such as `example.com/shop/`. HTTPS is needed for offline use and installing. For GitHub Pages, `.github/workflows/pages.yml` is included: it tests, builds and publishes on every push to `main`.

## What it does

| Asked for | How it works here |
|---|---|
| **Storefront** | Banner with a day and a night photo, category tiles, "new" and "promo" shelves, cards with badges and colour dots that change the photo, product view with gallery, options, details and pairings, footer with contacts |
| **Cart and WhatsApp** | Add, remove, undo, quantity, options with their own prices, running total, customer name, city and note, message preview, order number. The floating button appears with the first item, and the photo flies into it. The cart survives a reload and stays in step between tabs |
| **Search, filter, sort** | Results as you type, in all three languages at once. Forgives one typo (`candel`), and understands Korean initial consonants (`ㅎㅂ` finds 화병). Category tabs, four sort orders, empty state. The address keeps the selection, so it can be shared |
| **Three languages** | First visit follows the browser. Switching happens in place and is remembered. Every page also exists as `/`, `/en/` and `/ko/` |
| **Music** | Four original pieces: two for day, two for night, chosen by the visitor's clock. They play one after another, with next, volume and the current title. Nothing is downloaded before Play is pressed |
| **Button effects** | Press, shine sweep, ripple and light burst from the point of touch, light vibration on phones. The quiet click sound is off until switched on in the footer |
| **Phones first** | Tested from 320 to 1920 px. Main controls are at least 44 px high |
| **Performance** | See the measurements below |
| **SEO and sharing** | 45 pre-rendered pages, each with its own title, description, canonical, `hreflang`, Open Graph image and JSON-LD (`Product`, `Store`, `BreadcrumbList`, `ItemList`), plus a sitemap |
| **Accessibility** | Works by keyboard (`/` jumps to search), visible focus, real dialogs, live announcements, reduced-motion support, readable without JavaScript |
| **Dark and light** | Follows the system or the visitor's choice. The banner changes to the same scene at night, with the lamp on |
| **Easy editing** | One file, a form for it, a checker and a schema |

## Measured

Lighthouse 13.9, 17 December 2026. "Mobile" is Lighthouse's simulated mid-range phone on slow 4G.

**The live demo on GitHub Pages** (compressed, one run each):

| Page | Performance | Accessibility | Best practices | SEO | First paint | Largest paint | Blocking | Layout shift | Transfer |
|---|---|---|---|---|---|---|---|---|---|
| Home, mobile | 97 | 100 | 100 | 100 | 1.0 s | 1.2 s | 190 ms | 0 | 713 KB |
| Product page, mobile | 100 | 100 | 100 | 100 | 1.0 s | 1.4 s | 60 ms | 0 | 718 KB |
| Home, desktop | 100 | 100 | 100 | 100 | 0.4 s | 0.4 s | 0 ms | 0 | 438 KB |
| Product page, desktop | 100 | 100 | 100 | 100 | 0.3 s | 0.3 s | 0 ms | 0 | 484 KB |

**From the folder**, with `python3 -m http.server` (no compression): the home page on mobile scored 86, 96, 98, 98, 99 and 99 in six runs (median 98). The 86 came while other jobs were using the processor.

Most of the transfer is photos. After the page is ready, the service worker also saves the small product photos for offline use, and part of that is included in these figures.

## Technology, and why

**Runtime dependencies: none.** The store is plain HTML, CSS and JavaScript modules, about 22 KB of JavaScript and 6.5 KB of CSS after gzip. A framework would add weight and upkeep without adding anything this store needs: there are three changing areas (catalogue, product, cart) and no server data.

- **Shared templates.** `js/render.js` contains plain functions that return HTML. Node runs them to write the pages, the browser runs the same ones to update them, so the two cannot drift apart.
- **Pre-rendered pages, live data.** A page shows its content before any script runs. The script then compares `store.json` with the version the page was made from and redraws only if it changed.
- **View Transitions** carry a photo from its card into the product view and let cards glide when you filter or sort. Browsers without them simply switch.
- **`<dialog>`, `light-dark()`, `color-mix()`, scroll snap** replace what used to need libraries for pop-ups, themes and carousels.
- **Service worker.** Pages and `store.json` come from the network first, so prices are never stale while online. Photos come from the saved copy.
- **One font file**, 17 KB (Familjen Grotesk, SIL Open Font License). Korean uses the device's own font, because a Korean web font would weigh more than the whole store.

Only for development: `axe-core` (accessibility rules) and `playwright` (drives a real browser) in `tests/`. Only to remake the artwork: Blender's `bpy`, Pillow and NumPy.

```
site/            the store: upload this
  store.json       products, prices, texts, contacts, music  ← edit this
  editor.html      a form for store.json
  js/              core (logic), render (HTML), app (behaviour), fx, music, i18n, validate
  css/store.css    all styles; colours are variables at the top
  open-offline.html, p/, en/, ko/, sw.js, sitemap.xml …      ← written by the build
tools/           build.mjs, images.py, music.py
render/scene.py  the 3D scene every product image comes from
tests/           10 logic tests, 23 browser tests
```

## Tests

```
node tests/logic.test.mjs                                        # no packages
cd tests && npm install && npx playwright install chromium && npm test
ENGINE=webkit npm test                                            # the same in Safari's engine
```

The browser tests run the real store from a sub-folder. They cover the cart, the WhatsApp text, prices, search, languages, themes, music playing and moving on, keyboard use, back button, offline use, the double-click version, the editor, layout at seven widths, and an axe scan of every main screen in both themes. Latest run: [`docs/test-results.md`](docs/test-results.md).

## Where everything comes from

- **Product images:** 3D renders made for this store by `render/scene.py`. Shapes, glazes and lights are all code. They are not photographs of real goods, and the demo footer says so.
- **Music:** composed and synthesised by `tools/music.py`, without samples.
- **Icons:** drawn for this store. No brand logos are used, including WhatsApp's.
- **Font:** Familjen Grotesk, SIL Open Font License 1.1 (`site/assets/fonts/OFL.txt`).
- **Products, prices, address and labels:** invented sample data. "Kala Teduh" is a placeholder name; check that your own name is free to use.

Everything except the font is under the [MIT License](LICENSE).

## Honest limitations

- **An order is a message, not a payment.** The seller confirms stock, shipping and payment in the chat. The customer could edit the message before sending it, so check the total against your prices.
- **Stock is a switch**, not a count. Nothing is reserved while someone shops.
- **Sharing cards and Google need the build step** after product changes, as described above. The store itself does not.
- **One currency.** Prices are shown in the store's currency in every language.
- **Music is not saved for offline use**, to avoid using up visitors' data. Playlists change between day and night when a track ends, not in the middle of it.
- **The Indonesian and Korean texts** were written for this demo and not checked by a native-speaking editor. Have someone read them before launch.
- **Tested in two browser engines:** Chromium, and WebKit 27.2, the engine behind Safari. Not tested in Firefox or on physical phones.
- **The editor covers** products, texts and contacts. Categories, colour names, shelves and translated option labels are edited in the file itself.
