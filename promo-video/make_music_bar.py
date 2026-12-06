# Ambiance bar + musique lo-fi + bruitages synthétisés + voix (voix/final_*.wav) pour bar.html (32 s).
import numpy as np, wave
SR, DUR = 44100, 32.0
N = int(SR * DUR); out = np.zeros(N); rng = np.random.default_rng(5)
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
def keys(freqs, l, g=.05):  # piano électrique doux
    t = ts(l); s = sum(np.sin(2*np.pi*f*t + .8*np.sin(2*np.pi*f*2*t)*np.exp(-t*3)) for f in freqs)
    return s * np.exp(-t*1.6) * np.minimum(1, t*300) * g
def kick():
    t = ts(.3); return np.sin(2*np.pi*np.cumsum(48 + 90*np.exp(-t*30))/SR) * np.exp(-t*10)
def hat(l=.04):
    t = ts(l); return np.diff(rng.standard_normal(len(t)), prepend=0) * np.exp(-t*80) * .15
def snare():
    t = ts(.2); return band(rng.standard_normal(len(t)), 300, 5000) * np.exp(-t*25) * .25
def impact():
    t = ts(1.4); return (np.sin(2*np.pi*45*t) + rng.standard_normal(len(t))*.3*np.exp(-t*12)) * np.exp(-t*3.5)
# ambiance : brouhaha du bar + foule TV
amb = band(rng.standard_normal(N), 200, 1200); amb /= np.abs(amb).max()
t = ts(DUR)[:N]; mod = .6 + .4*np.sin(t*.7)**2 * np.sin(t*2.1+1)**2
end_fade = np.clip((25.8 - t) / .8, .25, 1)
out += amb * mod * .10 * end_fade
crowd = band(rng.standard_normal(N), 400, 3000); crowd /= np.abs(crowd).max()
out += crowd * (.05 + .03*np.sin(t*.5)**2) * end_fade
for t0 in (0.4, 0.55): add(tone(3200, .5, 9, .1), t0, .12)  # tintement de verres
# musique lo-fi 85 BPM
beat = 60 / 85; prog = [[220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 349.2], [164.8, 207.7, 246.9, 329.6]]
b = 0
while b * beat < 25.6:
    t0 = b * beat
    if b % 4 == 0: add(keys(prog[(b // 4) % 4], beat * 4), t0, 1.0)
    if b >= 4:
        if b % 2 == 0: add(kick(), t0, .45)
        else: add(snare(), t0, .5)
        add(hat(), t0 + beat/2, .7)
    b += 1
# pop à chaque bulle
for t0 in (2.4, 4.8, 9.3, 13.1, 17.9, 20.3): add(mix(tone(660, .12, 30), tone(990, .1, 35)*.6), t0, .35)
# "trombone triste" sur 90 €
for i, f in enumerate((392, 370, 349, 311)): add(tone(f, .5 if i < 3 else .9, 3, .6), 8.55 + i*.3, .13)
# ding UltraGoal
add(mix(tone(1318, .8, 4), tone(1976, .8, 4)*.5), 12.0, .3)
# caisse enregistreuse sur l'encart prix
add(band(rng.standard_normal(int(.08*SR)), 2000, 8000) * .5, 14.0, 1)
for i, f in enumerate((2093, 2637, 3136)): add(tone(f, .5, 6, .1), 14.1 + i*.06, .2)
add(mix(tone(784, .4, 8), tone(1046, .4, 8)), 14.6, .25)
# "hein ?!" étonnement
# réponse sûre de lui + étoiles
add(impact(), 22.8, .35)
for i in range(5): add(tone(1568 + i*160, .35, 8, .1), 23.1 + i*.14, .18)
# clink des verres
add(mix(tone(3100, .7, 6, .1), tone(4150, .6, 7, .1)*.6), 24.4, .3)
# fin : beat qui décolle
add(impact(), 25.8, .7)
beat2 = .5; b = 0
while 25.8 + b*beat2 < 31.6:
    t0 = 25.8 + b*beat2
    add(kick(), t0, .8); add(hat(), t0 + .25, 1.0)
    if b % 2: add(snare(), t0, .8)
    if b % 4 == 0: add(keys([220, 277.2, 329.6, 440], 2.0, .06), t0)
    b += 1
# voix + ducking de la musique pendant qu'ils parlent
VOIX = [("A1", 2.5), ("A2", 4.9), ("B1", 9.4), ("B2", 13.2), ("A3", 18.0), ("B3", 20.4), ("B4", 26.4)]
vox = np.zeros(N); duck = np.ones(N)
for n, t0 in VOIX:
    w = wave.open(f"voix/final_{n}.wav"); v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    i = int(t0 * SR); j = min(N, i + len(v)); vox[i:j] += v[: j - i]
    a, b2 = max(0, i - int(.15*SR)), min(N, j + int(.25*SR)); duck[a:b2] = .4
k = int(.12*SR); duck = np.convolve(duck, np.ones(k)/k, mode="same")
out = np.tanh(out*1.4); out /= np.abs(out).max(); out *= .55 * duck
vox /= np.abs(vox).max(); out += vox * .95
f = np.ones(N); fo = int(1.5*SR); f[-fo:] = np.linspace(1, 0, fo); f[:int(.5*SR)] = np.linspace(0, 1, int(.5*SR)); out *= f
out /= np.abs(out).max(); out *= .89
st = np.stack([out, np.roll(out, 120)], 1)
with wave.open("music-bar.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st*32767).astype(np.int16).tobytes())
print("ok")
