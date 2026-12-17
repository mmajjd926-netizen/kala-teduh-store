#!/usr/bin/env python3
"""render/out/*.png -> site/assets/img/*.webp (480 + 820 px), hero sizes, link-preview JPEGs and app icons. Needs Pillow."""
import sys, glob, os
from PIL import Image, ImageDraw, ImageFont
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); SRC, DST, ICO = f'{H}/render/out', f'{H}/site/assets/img', f'{H}/site/icons'
os.makedirs(DST, exist_ok=True); os.makedirs(ICO, exist_ok=True)
def fit(im, w): return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
for f in sorted(glob.glob(f'{SRC}/*.png')):
    n = os.path.basename(f)[:-4]
    try: im = Image.open(f); im.load()
    except OSError: continue  # still being written
    if n.startswith('hero'):
        _, mode, shape = n.split('_'); im = im.convert('RGB')
        for w in (1920, 1280) if shape == 'wide' else (1080, 640): fit(im, w).save(f'{DST}/hero-{mode}-{shape}-{w}.webp', quality=74, method=6)
        continue
    slug, glaze, view = n.split('_'); name = f'{slug}-{glaze if view == "main" else view}'
    im = im.convert('RGBA' if view == 'main' else 'RGB')
    for w in (820, 480): fit(im, w).save(f'{DST}/{name}-{w}.webp', quality=78, method=6, alpha_quality=80)
BG = (224, 233, 228)
def share(slug, glaze):
    f = f'{SRC}/{slug}_{glaze}_main.png'
    if not os.path.exists(f): return
    a = fit(Image.open(f).convert('RGBA'), 600); b = Image.new('RGB', (1200, 630), BG); b.paste(a, (300, 15), a); b.save(f'{DST}/share-{slug}.jpg', quality=82, optimize=True)
for f in glob.glob(f'{SRC}/*_top.png'): share(*os.path.basename(f).split('_')[:2])
if os.path.exists(f'{SRC}/hero_day_wide.png'):
    h = fit(Image.open(f'{SRC}/hero_day_wide.png').convert('RGB'), 1200); t = (h.height - 630) // 2 + 10; h.crop((0, t, 1200, t + 630)).save(f'{DST}/share.jpg', quality=84, optimize=True)
# icon: a moon jar, drawn at 4x and reduced
def icon(size, pad, radius):
    S = size * 4; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle((0, 0, S - 1, S - 1), radius * S, fill='#1b3c9c')
    u = (S - 2 * pad * S) / 100; X = lambda v: pad * S + v * u
    d.rounded_rectangle((X(33), X(8), X(67), X(26)), 3 * u, fill='#f2f5f2'); d.rounded_rectangle((X(34), X(80), X(66), X(93)), 2 * u, fill='#c99f6e'); d.ellipse((X(8), X(14), X(92), X(88)), fill='#f2f5f2'); return im.resize((size, size), Image.LANCZOS)
icon(192, .14, .22).save(f'{ICO}/icon-192.png', optimize=True); icon(512, .14, .22).save(f'{ICO}/icon-512.png', optimize=True); icon(512, .24, 0).convert('RGB').save(f'{ICO}/icon-maskable-512.png', optimize=True)
open(f'{ICO}/icon.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#1b3c9c"/><path fill="#c99f6e" d="M38 74h24v7H38z"/><rect x="38" y="19" width="24" height="13" rx="2" fill="#f2f5f2"/><ellipse cx="50" cy="50" rx="30" ry="27" fill="#f2f5f2"/></svg>\n')
print(len(glob.glob(f'{DST}/*.webp')), 'webp', sum(os.path.getsize(x) for x in glob.glob(f'{DST}/*')) // 1024, 'KB')
