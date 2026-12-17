// Background music. Nothing is downloaded or played until the visitor presses play.
import { isDay } from './core.js';
import { storage } from './fx.js';
export function createMusic(data, root, onChange) {
  const saved = parseFloat(storage.get('kt-volume')), s = { day: isDay(data), i: 0, playing: false, error: false, volume: saved >= 0 && saved <= 1 ? saved : .5, track: null };
  const list = () => (s.day ? data.music.day : data.music.night) || []; let el, fails = 0;
  const sync = () => { s.track = list()[s.i % Math.max(1, list().length)] || null; onChange(s); };
  /** Moves from the day to the night playlist (or back) when the visitor's clock says so. */
  const checkClock = () => { const d = isDay(data); if (d !== s.day) { s.day = d; s.i = 0; return true; } return false; };
  function audio() {
    if (el) return el;
    el = new Audio(); el.preload = 'none'; el.volume = s.volume;
    el.addEventListener('ended', () => next()); el.addEventListener('playing', () => { s.playing = true; s.error = false; fails = 0; onChange(s); }); el.addEventListener('pause', () => { s.playing = false; onChange(s); });
    el.addEventListener('error', () => { s.error = true; s.playing = false; onChange(s); if (++fails < list().length) next(); });
    return el;
  }
  function load() {
    sync(); if (!s.track) return; audio().src = new URL(`${root}assets/music/${s.track.file}`, document.baseURI).href;
    if ('mediaSession' in navigator) { navigator.mediaSession.metadata = new MediaMetadata({ title: s.track.title, artist: s.track.artist || '' }); navigator.mediaSession.setActionHandler('nexttrack', next); navigator.mediaSession.setActionHandler('play', play); navigator.mediaSession.setActionHandler('pause', () => el.pause()); }
  }
  async function play() { if (checkClock() || !el?.src) load(); try { await el.play(); } catch (e) { if (e.name !== 'AbortError') { s.playing = false; onChange(s); } } }
  function next() { if (!checkClock()) s.i = (s.i + 1) % Math.max(1, list().length); load(); return play(); }
  sync();
  return { state: s, next, toggle: () => s.playing ? el.pause() : play(), volume: v => { s.volume = v; if (el) el.volume = v; storage.set('kt-volume', v); }, tick: () => { if (!s.playing && checkClock()) { if (el) el.removeAttribute('src'); sync(); } } };
}
