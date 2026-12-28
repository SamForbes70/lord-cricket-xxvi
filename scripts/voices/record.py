"""Records the commentators' lines. See docs/pavilion/step13/SPOKEN_COMMENTARY.md.

python record.py lines.json <model.onnx> <voices.bin> <clips dir> <part> <parts>

Each clip is <clips dir>/<key>.wav, 24 kHz mono, silence trimmed and loudness evened. A clip already there is kept, so
only new or changed lines are recorded.
"""
import hashlib, json, os, re, sys, wave
import numpy as np
from kokoro_onnx import Kokoro

CAST = {"DOT": ("bf_alice", 0.98, 0.075), "BARNEY": ("bm_lewis", 1.12, 0.09), "HORRIE": ("bm_george", 0.92, 0.075)}


def key(speaker, text):
    return hashlib.sha256(f"{speaker}:{text}".encode()).hexdigest()[:12]


def said(text):
    """Capitals are for shouting on the page; the voice needs ordinary words."""
    return re.sub(r"\b[A-Z]{2,}\b", lambda m: m.group(0).capitalize(), text)


def main():
    lines, model, voices, out, part, parts = sys.argv[1:7]
    kokoro = Kokoro(model, voices)
    for at, speech in enumerate(json.load(open(lines))):
        path = os.path.join(out, key(speech["speaker"], speech["text"]) + ".wav")
        if at % int(parts) != int(part) or os.path.exists(path):
            continue
        voice, speed, loud = CAST[speech["speaker"]]
        audio, rate = kokoro.create(said(speech["text"]), voice=voice, speed=speed, lang="en-gb")
        heard = np.flatnonzero(np.abs(audio) > 0.01)
        audio = audio[max(0, heard[0] - rate // 50): heard[-1] + rate // 12]
        level = np.sqrt(np.mean(audio[np.abs(audio) > 0.01] ** 2))
        audio = np.tanh(audio * loud / level * 1.0)
        audio = audio * min(1, 0.9 / np.abs(audio).max())
        with wave.open(path + ".part", "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            w.writeframes((audio * 32767).astype(np.int16).tobytes())
        os.replace(path + ".part", path)


main()
