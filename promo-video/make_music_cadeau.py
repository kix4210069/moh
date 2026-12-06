# Musique + bruitages synthétisés (libres de droits) + voix (voix-cadeau/*.wav) pour cadeau.html (36 s).
import numpy as np, wave
SR, DUR = 44100, 36.0
N = int(SR * DUR); out = np.zeros(N); rng = np.random.default_rng(21)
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
def keys(freqs, l, g=.05):
    t = ts(l); return sum(np.sin(2*np.pi*f*t + .8*np.sin(2*np.pi*f*2*t)*np.exp(-t*3)) for f in freqs) * np.exp(-t*1.4) * np.minimum(1, t*300) * g
def pluck(f, l=.35):
    t = ts(l); return (np.sin(2*np.pi*f*t) + .4*np.sin(6*np.pi*f*t)) * np.exp(-t*9) * .12
def kick():
    t = ts(.3); return np.sin(2*np.pi*np.cumsum(48 + 90*np.exp(-t*30))/SR) * np.exp(-t*10)
def hat(l=.04):
    t = ts(l); return np.diff(rng.standard_normal(len(t)), prepend=0) * np.exp(-t*80) * .14
def snare():
    t = ts(.2); return band(rng.standard_normal(len(t)), 300, 5000) * np.exp(-t*25) * .25
def whoosh(l, lo=300, hi=4000):
    t = ts(l); return band(rng.standard_normal(len(t)), lo, hi) * np.sin(np.pi * t / l) ** 2 * .45
def impact():
    t = ts(1.4); return (np.sin(2*np.pi*45*t) + rng.standard_normal(len(t))*.3*np.exp(-t*12)) * np.exp(-t*3.5)
def pop():
    t = ts(.12); return np.sin(2*np.pi*np.cumsum(900 - 500*t/.12)/SR) * np.exp(-t*35) * .5
# --- musique de boutique (ukulélé/pluck joyeux, 100 BPM) jusqu'à l'idée, puis variation
beat = .6; prog = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]]
b = 0
while b * beat < 22.8:
    t0 = b * beat; ch = prog[(b // 4) % 4]
    sad = 5.8 < t0 < 15.8
    if b % 4 == 0: add(keys([f * (0.94 if sad else 1) for f in ch], beat * 4, .045), t0)
    add(pluck(ch[b % 3] * 2 * (0.94 if sad else 1)), t0 + beat / 2, .8)
    if not sad:
        add(kick(), t0, .35) if b % 2 == 0 else add(snare(), t0, .3)
        add(hat(), t0 + beat / 2, .6)
    b += 1
# --- bruitages boutique
add(mix(tone(1318, .4, 8), tone(1760, .4, 8)*.6), .25, .35)                         # notification
add(whoosh(.6, 600, 6000), 5.3, .6); add(impact(), 5.85, .45)                       # zoom + choc
add(whoosh(.5, 600, 6000), 8.2, .5)
for i, f in enumerate((392, 370, 349, 311)): add(tone(f, .45 if i < 3 else .9, 3, .6), 9.6 + i*.3, .12)  # « trop cher »
for k in range(14):                                                                 # grattage de tête
    add(band(rng.standard_normal(int(.07*SR)), 1500, 6000) * np.hanning(int(.07*SR)) * .25, 11.7 + k*.27)
for t0 in (12.0, 12.5, 13.0): add(pop(), t0, .6)
add(mix(tone(1568, 1.0, 3), tone(2093, 1.0, 3)*.6, tone(2637, 1.0, 3)*.4), 15.9, .3)  # ampoule « ding ! »
for i in range(10): add(tone(1046 * 2 ** (i / 12 * 2), .4, 6, .1), 16.6 + i*.05, .1)   # nuage magique
for i in range(3): add(pop(), 17.8 + i*.35, .7)
add(whoosh(.8), 22.6, .6)
# --- anniversaire
for k in range(3): add(tone(523 * (1 + k * .5), .25, 4, .9) * .4, 24.1 + k*.12, .25)     # trompette de fête
for k in range(10): add(band(rng.standard_normal(int(.05*SR)), 200, 2500) * np.hanning(int(.05*SR)) * .4, 24.9 + k*.13)  # paquet secoué
add(impact(), 26.3, .5); add(band(rng.standard_normal(int(.3*SR)), 2000, 9000) * np.exp(-ts(.3)*10), 26.3, .5)            # pop + confettis
cheer_l = 3.5; ch = band(rng.standard_normal(int(cheer_l*SR)), 400, 3500); ch /= np.abs(ch).max()
tt = ts(cheer_l); add(ch * np.minimum(1, tt*3) * np.exp(-tt*.7) * .25, 26.4)
b = 0
while 24.0 + b*.5 < 30.0:                                                            # beat de fête
    t0 = 24.0 + b*.5; add(kick(), t0, .6); add(hat(), t0 + .25, .8)
    if b % 2: add(snare(), t0, .6)
    if b % 4 == 0: add(keys([261.6, 329.6, 392, 523.2], 2.0, .05), t0)
    b += 1
# --- fin
add(impact(), 30.2, .7)
b = 0
while 30.2 + b*.5 < 35.4:
    t0 = 30.2 + b*.5; add(kick(), t0, .7); add(hat(), t0 + .25, .9)
    if b % 2: add(snare(), t0, .7)
    if b % 4 == 0: add(keys([220, 277.2, 329.6, 440], 2.0, .05), t0)
    b += 1
# --- voix + ducking
VOIX = [("R1", .7), ("R2", 6.0), ("R3", 8.6), ("R4", 11.8), ("R5", 16.6), ("R6", 20.7), ("R7", 24.4), ("M1", 27.2), ("V1", 30.8)]
vox = np.zeros(N); duck = np.ones(N)
for n, t0 in VOIX:
    w = wave.open(f"voix-cadeau/{n}.wav"); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    i = int(t0 * SR); j = min(N, i + len(v)); vox[i:j] += v[: j - i]
    duck[max(0, i - int(.15*SR)): min(N, j + int(.25*SR))] = .4
k = int(.12*SR); duck = np.convolve(duck, np.ones(k)/k, mode="same")
out = np.tanh(out*1.3); out /= np.abs(out).max(); out *= .55 * duck
vox /= np.abs(vox).max(); out += vox * .95
f = np.ones(N); fo = int(1.2*SR); f[-fo:] = np.linspace(1, 0, fo); f[:int(.3*SR)] = np.linspace(0, 1, int(.3*SR)); out *= f
out /= np.abs(out).max(); out *= .89
st = np.stack([out, np.roll(out, 110)], 1)
with wave.open("music-cadeau.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype(np.int16).tobytes())
print("ok")
