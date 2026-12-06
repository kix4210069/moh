# Bande-son + bruitages synthétisés (libres de droits) pour histoire.html (36 s).
import numpy as np, wave
SR, DUR = 44100, 36.0
N = int(SR * DUR); out = np.zeros(N); rng = np.random.default_rng(11)
def ts(l): return np.arange(int(l * SR)) / SR
def add(sig, t, g=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if 0 <= i < N: out[i:j] += sig[: j - i] * g
def mix(*a):
    L = max(len(x) for x in a); o = np.zeros(L)
    for x in a: o[:len(x)] += x
    return o
def band(n, lo, hi):
    F = np.fft.rfft(n); f = np.fft.rfftfreq(len(n), 1 / SR); F[(f < lo) | (f > hi)] = 0; return np.fft.irfft(F, len(n))
def tone(f, l, dec=6, h=.3):
    t = ts(l); return (np.sin(2*np.pi*f*t) + h*np.sin(4*np.pi*f*t)) * np.exp(-t*dec) * np.minimum(1, t*400)
def pad(freqs, l, g=.06):
    t = ts(l); env = np.minimum(1, t / .8) * np.minimum(1, (l - t) / .8)
    s = sum(np.sin(2*np.pi*f*t + np.sin(2*np.pi*.3*t)*.5) + .4*np.sin(2*np.pi*f*1.005*t) for f in freqs)
    return s * env * g
def kick():
    t = ts(.35); return np.sin(2*np.pi*np.cumsum(50 + 110*np.exp(-t*30))/SR) * np.exp(-t*9)
def hat(l=.05):
    t = ts(l); n = np.diff(rng.standard_normal(len(t)), prepend=0); return n*np.exp(-t*70)*.22
def clap():
    t = ts(.25); n = rng.standard_normal(len(t))
    return n * sum(np.exp(-np.maximum(t-d, 0)*60)*(t >= d) for d in (0, .01, .022)) * .2
def bass(f, l):
    t = ts(l); s = np.sign(np.sin(2*np.pi*f*t))*.5 + np.sin(2*np.pi*f*t); return s*np.minimum(1, t*200)*np.exp(-t*3)*.26
def thud():
    t = ts(.5); return (np.sin(2*np.pi*np.cumsum(40 + 80*np.exp(-t*25))/SR) + band(rng.standard_normal(len(t)), 100, 1500)*.4*np.exp(-t*20)) * np.exp(-t*7)
def click():
    t = ts(.04); return band(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t*150) * .6
def whoosh(l, lo=300, hi=3000):
    t = ts(l); n = band(rng.standard_normal(len(t)), lo, hi); return n * np.sin(np.pi * t / l) ** 2 * .5
def riser(l):
    t = ts(l); k = t / l; return (band(rng.standard_normal(len(t)), 800, 8000)*.2 + np.sin(2*np.pi*np.cumsum(200 + 1500*k**2)/SR)*.15) * k**2
def impact():
    t = ts(1.6); return (np.sin(2*np.pi*42*t) + rng.standard_normal(len(t))*.35*np.exp(-t*10)) * np.exp(-t*3)
# --- A : messages (0–5.6)
add(pad([220, 261.6, 329.6], 5.8), 0, .9)
for t0 in (0.7, 1.5, 2.3, 4.5): add(mix(tone(880, .18, 25), tone(1320, .12, 30)*.5), t0, .35)
for k in range(6): add(click(), 3.0 + k * .11, .25)
add(tone(1046, .12, 25), 3.7, .3); add(tone(1568, .2, 20), 3.78, .3)
# --- B : armoire (5.6–9.6)
add(pad([110, 130.8, 155.6], 4.2, .07), 5.5)
for t0 in (6.6, 7.2, 7.8): add(thud(), t0, .8)
add(whoosh(.6, 200, 1500), 9.1, .5)
# --- C : commande (9.6–17.2) — beat 120 BPM
roots = [55.0, 43.65, 49.0, 41.2]
b = 0
while 9.6 + b*.5 < 17.2:
    t0 = 9.6 + b*.5; bar = (b // 4) % 4
    add(kick(), t0, .75); add(hat(), t0 + .25, .7)
    if b % 2: add(clap(), t0)
    add(bass(roots[bar], .45), t0 + .25)
    b += 1
add(click(), 11.8, .9); add(click(), 14.3, .9)
for k in range(4): add(click(), 12.6 + k*.22, .5)
add(click(), 13.6, .5)
add(mix(tone(1318, .3, 10), tone(1760, .3, 10)*.6), 14.38, .35)            # ajouté
add(tone(1568, .25, 12), 15.15, .3); add(tone(2093, .3, 10), 15.25, .3)  # +2 potes
for i, f in enumerate((523, 659, 784, 1046)): add(tone(f, .5, 5), 15.9 + i*.08, .3)  # validée
add(whoosh(.5), 16.9, .5)
# --- D : attente (17.2–21.2)
add(pad([146.8, 174.6, 220], 4.2, .05), 17.2)
tt = 17.6; gap = .32
while tt < 19.3: add(click(), tt, .7); add(tone(2400, .03, 120), tt, .1); tt += gap; gap = max(.08, gap*.85)
add(riser(1.6), 17.8, .6)
add(mix(tone(1174, .5, 6), tone(1760, .5, 6)*.5), 19.5, .45); add(tone(1568, .6, 5), 19.62, .35)
# --- E : unboxing (21.2–25.2)
for k in range(8): add(thud()*.25, 21.5 + k*.07, .5)
add(whoosh(.7, 400, 5000), 22.0, .8)
add(pad([261.6, 329.6, 392, 523.2], 3.0, .07), 22.3)
for i, f in enumerate((1046, 1318, 1568, 2093, 2637)): add(tone(f, .8, 4, .1), 22.4 + i*.09, .15)
# --- F : stade (25.2–31.2)
crowd_l = 31.2 - 25.2 + 4.8
cr = band(rng.standard_normal(int(crowd_l*SR)), 250, 2500); cr /= np.abs(cr).max()
t = ts(crowd_l); env = .18 + .1*np.sin(t*1.3)**2
gi = 27.6 - 25.2; env = env + np.clip((t - gi)*4, 0, 1) * .55 * np.exp(-np.maximum(t - gi - 1.2, 0)*.45)
env *= np.minimum(1, t / .4) * np.clip((crowd_l - t)/1.5, 0, 1)
add(cr*env, 25.2, .9)
for k in range(5): add(thud()*.6, 25.4 + k*.42, .7 + k*.06)   # battements de cœur
add(riser(1.0), 26.6, .7)
add(impact(), 27.6, 1.0); add(whoosh(.3, 2000, 9000), 27.55, .6)
# coup de sifflet (2 notes) juste après le but
for t0, l in ((27.9, .25), (28.2, .5)):
    tt_ = ts(l); w = np.sin(2*np.pi*np.cumsum(2900 + 120*np.sin(2*np.pi*45*tt_))/SR) * np.minimum(1, tt_*80) * np.minimum(1, (l-tt_)*40)
    add(w*.12, t0)
b = 0
while 27.6 + b*.5 < 35.0:
    t0 = 27.6 + b*.5; bar = (b // 4) % 4
    add(kick(), t0, .9); add(hat(), t0 + .25, .8); add(hat(.03), t0 + .125, .3); add(hat(.03), t0 + .375, .3)
    if b % 2: add(clap(), t0, 1.2)
    add(bass([55.0, 55.0, 43.65, 49.0][bar]*1, .45), t0 + .25)
    b += 1
# --- G : fin
add(impact(), 31.2, .6)
add(pad([220, 277.2, 329.6, 440], 4.6, .06), 31.2)
f = np.ones(N); fo = int(2.0*SR); f[-fo:] = np.linspace(1, 0, fo); out *= f
out = np.tanh(out*1.3); out /= np.abs(out).max(); out *= .89
st = np.stack([out, np.roll(out, 110)], 1)
with wave.open("music-histoire.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype(np.int16).tobytes())
print("ok")
