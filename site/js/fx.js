// Touch feedback: ripple + light burst, optional click sound, and the photo that flies into the cart.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const storage = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let ac;
export const soundOn = () => storage.get('kt-sound') === '1';
export const setSound = on => { storage.set('kt-sound', on ? '1' : '0'); if (on) tick(); };
/** A short, quiet ceramic "tink". Off unless the visitor turns it on. */
export function tick(up = false) {
  if (!soundOn()) return;
  try {
    ac ||= new AudioContext(); ac.resume(); const t = ac.currentTime;
    for (const [f, g] of up ? [[1320, .05], [1980, .035]] : [[1040, .04], [2350, .015]]) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = f; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + .16); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + .17); }
  } catch { /* no audio device */ }
}
export function press(btn, x, y) {
  const r = btn.getBoundingClientRect(); if (!x && !y) { x = r.left + r.width / 2; y = r.top + r.height / 2; }
  if (calm()) return;
  for (const c of ['ripple', 'burst']) { const s = document.createElement('i'); s.className = `fx ${c}`; s.style.cssText = `left:${x - r.left}px;top:${y - r.top}px;--d:${r.width * 2.1}px`; btn.append(s); setTimeout(() => s.remove(), 650); }
  btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit'); setTimeout(() => btn.classList.remove('hit'), 520);
}
export function flyTo(img, target) {
  if (!img || calm() || !img.animate) return Promise.resolve();
  const a = img.getBoundingClientRect(), b = target.getBoundingClientRect(), f = img.cloneNode(); if (!a.width) return Promise.resolve();
  f.removeAttribute('loading'); f.className = 'fly'; f.alt = ''; f.style.cssText = `left:${a.left + a.width / 2 - 60}px;top:${a.top + a.height / 2 - 60}px`;
  (document.querySelector('dialog[open]') || document.body).append(f);
  const dx = innerWidth - 80 - (a.left + a.width / 2), dy = innerHeight - 50 - (a.top + a.height / 2);
  return f.animate([{ transform: `scale(${Math.min(a.width / 120, 2.4)})`, opacity: 1 }, { transform: `translate(${dx * .55}px,${dy * .35 - 70}px) scale(1)`, opacity: 1, offset: .55 }, { transform: `translate(${dx}px,${dy}px) scale(.25)`, opacity: .3 }], { duration: 620, easing: 'cubic-bezier(.4,.1,.3,1)' }).finished.catch(() => {}).then(() => f.remove());
}
/** Runs a page change inside a View Transition where the browser supports it. */
export function morph(fn) { if (!document.startViewTransition || calm() || document.querySelector('dialog[open]')) { fn(); return Promise.resolve(); } const t = document.startViewTransition(fn); t.ready.catch(() => {}); t.finished.catch(() => {}); return t.updateCallbackDone; }
