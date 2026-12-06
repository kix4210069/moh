# Bande-son synthétisée (libre de droits) : 120 BPM, 24 s, calée sur les coupes de la vidéo.
import numpy as np, wave
SR, DUR, BPM = 44100, 24.0, 120
beat = 60 / BPM
N = int(SR * DUR); out = np.zeros(N)
rng = np.random.default_rng(7)
def add(sig, t, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if i < N: out[i:j] += sig[: j - i] * g
def kick():
    t = np.arange(int(.35 * SR)) / SR
    f = 50 + 110 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)
def hat(l=.05):
    t = np.arange(int(l * SR)) / SR
    n = rng.standard_normal(len(t)); n = np.diff(n, prepend=0)
    return n * np.exp(-t * 70) * .25
def clap():
    t = np.arange(int(.25 * SR)) / SR
    n = rng.standard_normal(len(t))
    env = sum(np.exp(-np.maximum(t - d, 0) * 60) * (t >= d) for d in (0, .01, .022)) * .4
    return n * env * .5
def bass(freq, l):
    t = np.arange(int(l * SR)) / SR
    s = np.sign(np.sin(2 * np.pi * freq * t)) * .5 + np.sin(2 * np.pi * freq * t)
    return s * np.minimum(1, t * 200) * np.exp(-t * 3) * .28
def impact():
    t = np.arange(int(1.2 * SR)) / SR
    return (np.sin(2 * np.pi * 45 * t) * .9 + rng.standard_normal(len(t)) * .3 * np.exp(-t * 12)) * np.exp(-t * 4)
def riser(l):
    t = np.arange(int(l * SR)) / SR
    n = rng.standard_normal(len(t)); k = t / l
    sw = np.sin(2 * np.pi * np.cumsum(200 + 1800 * k ** 2) / SR)
    return (n * .15 + sw * .2) * k ** 2
def stab(freqs, l=.4):
    t = np.arange(int(l * SR)) / SR
    s = sum(np.sin(2 * np.pi * f * t) + .5 * np.sin(4 * np.pi * f * t) for f in freqs)
    return s * np.exp(-t * 6) * .08
roots = [55.0, 55.0, 43.65, 49.0]          # A A F G
chords = [[220, 261.6, 329.6], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]]
CUTS = [3.0, 8.0, 11.0, 15.5, 19.0]
nb = int(DUR / beat)
for b in range(nb):
    t = b * beat; bar = int(t // 2) % 4
    if t < 1.0 or 10.0 <= t < 11.0 or t >= 22.5:  # breaks
        if t < 1.0 or t >= 22.5: continue
        add(hat(), t, .6); add(hat(), t + beat / 2, .6); continue
    add(kick(), t, .9)
    add(hat(), t + beat / 2, .8); add(hat(.03), t + beat / 4, .35); add(hat(.03), t + 3 * beat / 4, .35)
    if t >= 3.0 and b % 2 == 1: add(clap(), t)
    add(bass(roots[bar], beat * .9), t + beat / 2)
    if b % 4 == 0 and t >= 3.0: add(stab(chords[bar]), t)
add(riser(2.0), 9.0, .9); add(riser(1.0), 2.0, .6); add(riser(1.0), 18.0, .6)
for c in CUTS + [0.1]: add(impact(), c, .7)
add(impact(), 19.0, .5)
# fade out
f = np.ones(N); fo = int(1.5 * SR); f[-fo:] = np.linspace(1, 0, fo); out *= f
out = np.tanh(out * 1.2); out /= np.abs(out).max(); out *= .89
st = np.stack([out, np.roll(out, 90)], 1)
with wave.open("music.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes())
print("ok")
