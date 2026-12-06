# Génère les répliques avec Piper (voix françaises libres rhasspy/piper v0.0.2).
# Les deux personnages utilisent la voix "gilles" ; Karim est rehaussé en hauteur (ffmpeg) pour être distinct. Usage : python3 make_voices.py <dossier_des_voix>
import sys, wave, numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig
VD = sys.argv[1]
V = {"A": f"{VD}/voice-fr-gilles-low/fr-gilles-low.onnx", "B": f"{VD}/voice-fr-gilles-low/fr-gilles-low.onnx"}
LINES = [
    ("A1", "A", "J'aimerais bien le même maillot que toi.", 0.95),
    ("A2", "A", "Mais, quatre-vingt-dix euros, je peux pas me le permettre.", 0.95),
    ("B1", "B", "J'ai une meilleure solution : Ultra Gôle !", 0.95),
    ("B2", "B", "Pour deux maillots, le troisième est offert. Et c'est beaucoup moins cher !", 0.92),
    ("A3", "A", "Ah bon ? Et c'est fiable ?", 0.95),
    ("B3", "B", "Oui. Tu peux y aller les yeux fermés.", 1.0),
    ("B4", "B", "Ultra Gôle. Le même maillot, sans te ruiner.", 1.0),
]
voices = {k: PiperVoice.load(p) for k, p in V.items()}
for name, who, text, ls in LINES:
    v = voices[who]
    cfg = SynthesisConfig(length_scale=ls, noise_scale=0.6, noise_w_scale=0.7)
    with wave.open(f"voix/{name}.wav", "wb") as w:
        v.synthesize_wav(text, w, syn_config=cfg)
    w = wave.open(f"voix/{name}.wav"); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), np.int16)
    env = np.abs(x.astype(float)) > 800; idx = np.where(env)[0]
    print(name, who, sr, "total %.2f s, voix %.2f→%.2f s" % (len(x) / sr, idx[0] / sr, idx[-1] / sr))
