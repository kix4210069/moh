# Voix de « Le cadeau » avec Piper (voix française libre "gilles", rhasspy/piper v0.0.2).
# Rayan = voix rehaussée, Mehdi = voix plus grave, voix off = voix normale.
# (Éviter « ? » et « … » : cette voix les gère mal.)
# Usage : python3 make_voices_cadeau.py <dossier_des_voix>
import sys, wave, subprocess, json, numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig
VD = sys.argv[1]
voice = PiperVoice.load(f"{VD}/voice-fr-gilles-low/fr-gilles-low.onnx")
FX = {"R": "rubberband=pitch=1.12:tempo=1.03:formant=preserved,", "M": "rubberband=pitch=0.9:formant=preserved,", "V": ""}
LINES = [
    ("R1", "R", "Demain, c'est l'anniversaire de Mehdi. Je vais lui offrir un maillot !", 0.95),
    ("R2", "R", "Cent euros, c'est une blague.", 0.95),
    ("R3", "R", "Et celui-là aussi. C'est beaucoup trop cher !", 0.95),
    ("R4", "R", "Bon. Il doit y avoir mieux.", 1.0),
    ("R5", "R", "Mais oui, Ultra Gôle ! Deux maillots achetés, le troisième offert !", 0.95),
    ("R6", "R", "Un pour Mehdi, et deux pour moi !", 0.95),
    ("R7", "R", "Joyeux anniversaire, Mehdi !", 0.95),
    ("M1", "M", "Trop bien, merci frère !", 0.95),
    ("V1", "V", "Ultra Gôle. Deux maillots achetés, le troisième offert.", 1.0),
]
env = {}
for name, who, text, ls in LINES:
    raw = f"voix-cadeau/{name}_raw.wav"
    with wave.open(raw, "wb") as w:
        voice.synthesize_wav(text, w, syn_config=SynthesisConfig(length_scale=ls, noise_scale=0.5, noise_w_scale=0.6))
    out = f"voix-cadeau/{name}.wav"
    af = FX[who] + ("silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
                    "highpass=f=90,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,aresample=44100")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", raw, "-af", af, "-ar", "44100", "-ac", "1", out], check=True)
    w = wave.open(out); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float)
    hop = sr // 30; r = np.array([np.sqrt((x[i:i+hop]**2).mean()) for i in range(0, len(x) - hop + 1, hop)])
    env[name] = [round(float(v), 2) for v in np.clip(r / np.percentile(r, 95), 0, 1)]
    win = int(.1*sr); act = "".join("#" if np.sqrt((x[i:i+win]**2).mean()) > 1500 else "." for i in range(0, len(x) - win, win))
    print(f"{name} {len(x)/sr:.2f}s {act}")
json.dump(env, open("voix-cadeau/enveloppes.json", "w"))
