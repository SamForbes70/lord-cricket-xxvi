"""Records the commentators' lines. See docs/pavilion/step13/SPOKEN_COMMENTARY.md.

python record.py lines.json <model.onnx> <voices.bin> <clips dir> <part> <parts>

Each clip is <clips dir>/<key>.wav, 24 kHz mono, silence trimmed and loudness evened. A clip already there is kept, so
only new or changed lines are recorded.
"""
import hashlib, json, os, re, sys, wave
import numpy as np
import onnxruntime
from kokoro_onnx import Kokoro

CAST = {"DOT": ("bf_alice", 0.98, 0.075), "BARNEY": ("bm_lewis", 1.12, 0.09), "HORRIE": ("bm_george", 0.92, 0.075)}


def key(speaker, text):
    return hashlib.sha256(f"{speaker}:{text}".encode()).hexdigest()[:12]


# Words the voice gets wrong as they are spelled. Only the voice reads these: the page keeps its own spelling, and so does the
# clip's name, so a clip already recorded must be deleted before it is said the new way.
RESPELLED = {
    "take a bow!": "take a bough!",
    "having a row with": "having a rau with",
    "Rain, rows,": "Rain, raos,",
    "I read, was": "I red, was",
    "I read of a": "I red of a",
    "What've you read?": "What've you red?",
    "Sion Mills": "Sighon Mills",
    "calamari": "callamahry",
    "BZZZT!": "Buzzz!",
    "He-e-e-ere": "Heeere",
    "WHOOOOSH!": "Whoosh!",
    "Mmmf!": "Mumph!",
    "OW!": "Ouw!",
    "Hm?": "Hmmm?",
    "Shh! Here": "Shush! Here",
    "Is that a tear?": "Is that a teer?",
    # The owner's names for new cricketers: REJ-en-ald and pa-HEE-ree. Parnham (PARN-um) and Baley (BAY-lee) come out right.
    "Regenald": "Rejjenald",
    "Pahiry": "Pahiri",
    "Club XI won": "Club Eleven won",
    "1929/30": "nineteen twenty-nine thirty",
    "Bluey": "Blooey",
    "Geelong": "Jillong",
    "Ranga": "Rang-a",
    "ranga": "rang-a",
    "Bastard": "Barstard",
    "bastard": "barstard",
}
# Where no spelling gives the sound, the sounds themselves: as the voice has them, and as they should be.
RESOUNDED = {"pahˈiəɹi": "pahˈiːɹi"}
# Said straight after a shout, "bugger" loses its middle: the two halves are recorded apart and joined. The owner left the
# choice among five tries to us; this is the first (item 444).
APART = {
    "Nothing! Bugger all!": ("nˈʌθɪŋ!", "bˈʌɡəɹ ˈɔːl!"),
    "Three in a row! Bugger me!": ("θɹˈiː ˌɪnɐ ɹˈəʊ!", "bˈʌɡə mˌiː!"),
}


def said(text):
    """Capitals are for shouting on the page; the voice needs ordinary words."""
    for page, voice in RESPELLED.items():
        text = text.replace(page, voice)
    return re.sub(r"\b[A-Z]{2,}\b", lambda m: m.group(0).capitalize(), text)


def trimmed(audio, rate):
    heard = np.flatnonzero(np.abs(audio) > 0.01)
    return audio[max(0, heard[0] - rate // 50): heard[-1] + rate // 12]


def main():
    lines, model, voices, out, part, parts = sys.argv[1:7]
    # One thread each, and no spinning while it waits: on a busy machine that records three times as many lines.
    options = onnxruntime.SessionOptions()
    options.intra_op_num_threads = 1
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    kokoro = Kokoro.from_session(onnxruntime.InferenceSession(model, options, providers=["CPUExecutionProvider"]), voices)
    for at, speech in enumerate(json.load(open(lines))):
        path = os.path.join(out, key(speech["speaker"], speech["text"]) + ".wav")
        if at % int(parts) != int(part) or os.path.exists(path):
            continue
        voice, speed, loud = CAST[speech["speaker"]]
        text, sounds = said(speech["text"]), None
        if "Pahiry" in speech["text"]:
            sounds = kokoro.tokenizer.phonemize(text, "en-gb")
            for wrong, right in RESOUNDED.items():
                sounds = sounds.replace(wrong, right)
        pieces = APART.get(speech["text"], (sounds or text,))
        by_sound, said_so = sounds is not None or speech["text"] in APART, []
        for piece in pieces:
            audio, rate = kokoro.create(piece, voice=voice, speed=speed, lang="en-gb", is_phonemes=by_sound)
            said_so += [trimmed(audio, rate), np.zeros(rate // 12, np.float32)]
        audio = trimmed(np.concatenate(said_so), rate) if len(pieces) > 1 else said_so[0]
        level = np.sqrt(np.mean(audio[np.abs(audio) > 0.01] ** 2))
        audio = np.tanh(audio * loud / level * 1.0)
        audio = audio * min(1, 0.9 / np.abs(audio).max())
        with wave.open(path + ".part", "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate)
            w.writeframes((audio * 32767).astype(np.int16).tobytes())
        os.replace(path + ".part", path)


main()
