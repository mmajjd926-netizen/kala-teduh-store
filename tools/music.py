#!/usr/bin/env python3
"""Composes the four demo tracks from scratch (seeded synthesis, no samples) and writes MP3s.
Uses the MIT-licensed local-audio-suite by the same author: pip install git+https://github.com/mmajjd926-netizen/local-audio-suite"""
import os, subprocess, numpy as np
from audiosuite import music
from audiosuite.loudness import normalize
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'site', 'assets', 'music'); os.makedirs(D, exist_ok=True)
def track(file, title, prompt, dur, seed, bpm, instruments, swing, bright, rev):
    song = music.compose(prompt, dur, seed, bpm); st = song.style
    st.instruments, st.swing, st.brightness, st.reverb = instruments, swing, bright, rev
    keep = music.style_from_prompt; music.style_from_prompt = lambda *a, **k: st      # compose again with the edited instruments
    try: song = music.compose(prompt, dur, seed, bpm)
    finally: music.style_from_prompt = keep
    x = np.asarray(music.render(song, seed), float); x = x if x.shape[0] > x.shape[1] else x.T
    sr = music.SR; n, m = int(sr * 1.5), int(sr * 5); x[:n] *= np.linspace(0, 1, n)[:, None] ** 1.5; x[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5
    y = normalize(x, sr, -19.0, -1.5); y = y[0] if isinstance(y, tuple) else y; y = np.asarray(y)
    p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', '-metadata', f'title={title}', '-metadata', 'artist=Kala Teduh', '-metadata', 'copyright=MIT', f'{D}/{file}'], input=y.astype('<f4').tobytes()); print(file, len(y) / sr, st.bpm, p.returncode)
track('day-1-teras-pagi.mp3', 'Teras Pagi', 'lofi calm morning', 84, 11, 76, ['keys', 'bass', 'pad', 'pluck'], .12, .6, .3)
track('day-2-jendela-terbuka.mp3', 'Jendela Terbuka', 'soft happy summer', 80, 23, 92, ['pluck', 'bass', 'pad', 'bells'], .08, .6, .32)
track('night-1-lampu-terakhir.mp3', 'Lampu Terakhir', 'lofi cozy', 96, 37, 60, ['keys', 'pad', 'bass'], .1, .35, .45)
track('night-2-hujan-jauh.mp3', 'Hujan Jauh', 'calm mellow', 92, 52, 56, ['bells', 'pad', 'strings'], .0, .35, .5)
