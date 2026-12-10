#!/usr/bin/env python
"""Record the narration, shape its pauses, and time every word.

  node story.mjs narrate <project> [--voice NAME] [--rate +5%] [--flat]

Reads narration.txt, writes out/voice.wav and cues.json (word timings, caption groups, sentence times).

Pacing. The voice service speaks with near-identical gaps after every sentence, which is what makes it sound
machine-made. After recording, each gap is re-timed by what it means:
  comma / dash          short breath, left natural
  end of a list item    quick ("Whale song. Thunder.")
  end of a sentence     a normal beat, longer after a long sentence or a question
  before a short punch  a held beat ("... Probably not.")
  blank line            paragraph pause: a new thought
  [pause]  [beat]       written in narration.txt where you want an extra half second / a full second
`--flat` keeps the service's own timing. story.json: "language": "en" | "hi" | "ur" (picks the default voice),
"voice": {"name", "rate", "pacing": 1.0} (pacing scales all pauses),
"pronounce": {"Ötzi": "Urtsi"} (said that way, shown as written)."""
import argparse, asyncio, difflib, re, subprocess, sys, time, unicodedata, wave
import numpy as np
import edge_tts
from _common import project, read_json, write_json, read_text, script_hash, trust
try:
    from edge_tts import network as _net
    trust(_net.SSL_CTX)          # the voice library trusts certifi only; add any proxy certificate
except Exception: pass

MARK = re.compile(r"\[(pause|beat)\]", re.I)

def norm(s):
    """Letters and digits of any script (Latin, Devanagari, Urdu …); accents and vowel signs are dropped."""
    return "".join(c for c in unicodedata.normalize("NFKD", s.lower()) if unicodedata.category(c)[0] in "LN")

# sentence ends and commas in English, Hindi (। ॥) and Urdu (۔ ؟ ، ؛)
END = r"[.!?…।॥۔؟]['\")\]”’]*$"
CAPEND = r"[.!?…:;।॥۔؟؛]['\")\]”’]*$"
COMMA = (",", "—", "–", "،")
TURN = re.compile(r"(and|but|then|until|yet|so|लेकिन|पर|फिर|और|तो|मगर|لیکن|پر|پھر|اور|تو|مگر)(\b|$)")
# default voice per "language" in story.json (female for Hindi and Urdu)
VOICES = {"en": "en-US-AndrewMultilingualNeural", "hi": "hi-IN-SwaraNeural", "ur": "ur-PK-UzmaNeural"}

async def synth(text, voice, rate, mp3):
    words = []
    com = edge_tts.Communicate(text, voice=voice, rate=rate, boundary="WordBoundary")
    with open(mp3, "wb") as f:
        async for ch in com.stream():
            if ch.get("type") == "audio":
                f.write(ch["data"])
            elif ch.get("type") == "WordBoundary":
                s = ch["offset"] / 1e7
                words.append({"w": ch["text"], "s": s, "e": s + ch["duration"] / 1e7})
    return words

def read_wav(path):
    with wave.open(str(path), "rb") as w:
        sr, ch = w.getframerate(), w.getnchannels()
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, ch).astype(np.float64) / 32768
    return a, sr

def write_wav(path, a, sr):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(a.shape[1]); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())

def target_pause(i, words, sent_len_before, sent_len_after, gap):
    """How long the silence after word i should be, or None to leave it alone."""
    w = words[i]; raw = w["raw"]; nxt = words[i + 1]["raw"]
    end = re.search(END, raw)
    t = None
    if w["para"]:
        t = 0.72
    elif end:
        t = 0.42
    elif re.search(r"[,;،؛]$", raw):
        t = min(max(gap, 0.14), 0.30)
    elif re.search(r"[:—–]$", raw):
        t = min(max(gap, 0.22), 0.36)
    if t is not None and (end or w["para"]):
        if raw.rstrip("'\")]”’").endswith(("?", "؟")): t += 0.14                 # let a question hang
        if sent_len_before <= 3 and sent_len_after <= 4 and not w["para"]: t = min(t, 0.26)   # list items run together
        if sent_len_before >= 14: t += 0.08                               # breath after a long line
        if sent_len_after <= 4 and sent_len_before > 3: t += 0.12         # hold before a short punch line
        if TURN.match(nxt.lower()): t += 0.06
        t = min(t, 1.0)
    if w["extra"]:
        t = (t if t is not None else gap) + w["extra"]
    if t is None: return None
    jitter = (((i * 2654435761) % 1000) / 1000 - 0.5) * 0.07              # people are never metronomic
    return max(0.1, t + (jitter if (end or w["para"]) else 0))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("project"); ap.add_argument("--voice"); ap.add_argument("--rate"); ap.add_argument("--flat", action="store_true")
    a = ap.parse_args(); p = project(a.project)
    story = read_json(p / "story.json", {}); vcfg = story.get("voice", {})
    script = read_text(p / "narration.txt").strip()
    if not script: sys.exit("narration.txt is empty")
    lang = (story.get("language") or "en").lower()[:2]
    voice = a.voice or vcfg.get("name") or VOICES.get(lang, VOICES["en"])
    rate = a.rate or vcfg.get("rate", "+0%")
    pacing = float(vcfg.get("pacing", 1.0))

    # tokens of the written script, with paragraph ends and [pause] marks attached to the word before them
    toks = []
    for para in re.split(r"\n\s*\n", script):
        for t in para.split():
            m = MARK.fullmatch(t)
            if m:
                if toks: toks[-1]["extra"] += 0.45 if m.group(1).lower() == "pause" else 0.9
                continue
            toks.append({"t": MARK.sub("", t), "para": False, "extra": 0.0})
        if toks: toks[-1]["para"] = True
    toks[-1]["para"] = False
    spoken = MARK.sub(" ", script)
    for k, v in (story.get("pronounce") or {}).items():
        spoken = spoken.replace(k, v)

    out = p / "out"; out.mkdir(exist_ok=True); mp3 = out / "voice.mp3"; err = "empty audio"
    for attempt in range(6):                       # the free voice service drops connections now and then
        try:
            bw = asyncio.run(synth(spoken, voice, rate, mp3))
            if bw and mp3.stat().st_size > 2000: break
        except Exception as e:
            err = e
        if attempt == 5: sys.exit(f"Voice service failed six times: {err}")
        time.sleep(2 + attempt * 2)
    raw_wav = out / "voice_raw.wav"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(mp3), "-ar", "48000", "-ac", "2", str(raw_wav)], check=True)
    mp3.unlink()

    # map every written word onto the spoken word timings (keeps punctuation and spelling)
    B = ""; bmap = []
    for i, w in enumerate(bw):
        n = norm(w["w"]) or "x"
        bmap += [(i, k / len(n), (k + 1) / len(n)) for k in range(len(n))]; B += n
    A = ""; spans = []
    for tk in toks:
        n = norm(tk["t"]); spans.append((len(A), len(A) + len(n))); A += n
    a2b = [None] * len(A)
    for blk in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
        for k in range(blk.size): a2b[blk.a + k] = blk.b + k
    last = 0
    for i in range(len(a2b)):
        if a2b[i] is None: a2b[i] = min(last, len(B) - 1)
        else: last = a2b[i]
    words = []
    for tk, (c0, c1) in zip(toks, spans):
        if c1 == c0:                               # a bare dash etc.: glue to the previous word
            if words:
                words[-1]["raw"] += " " + tk["t"]; words[-1]["para"] |= tk["para"]; words[-1]["extra"] += tk["extra"]
            continue
        i0, f0, _ = bmap[a2b[c0]]; i1, _, f1 = bmap[a2b[c1 - 1]]
        s = bw[i0]["s"] + f0 * (bw[i0]["e"] - bw[i0]["s"]); e = bw[i1]["s"] + f1 * (bw[i1]["e"] - bw[i1]["s"])
        if words and s < words[-1]["e"]: s = words[-1]["e"]
        words.append({"raw": tk["t"], "s": s, "e": max(e, s + 0.05), "para": tk["para"], "extra": tk["extra"]})

    # sentence index of every word
    sid, k = [], 0
    for w in words:
        sid.append(k)
        if re.search(END, w["raw"]): k += 1
    slen = {j: sid.count(j) for j in set(sid)}

    # re-time the pauses
    audio, sr = read_wav(raw_wav)
    report = []
    if not a.flat:
        level = np.convolve(np.abs(audio).max(axis=1), np.ones(480) / 480, mode="same")   # 10 ms smoothing
        pieces, cursor, shift = [], 0, 0.0
        fade = int(0.006 * sr)
        for i in range(len(words) - 1):
            w = words[i]; w["s"] += shift; w["e"] += shift
            gap = words[i + 1]["s"] - (w["e"] - shift)
            tgt = target_pause(i, words, slen[sid[i]], slen.get(sid[i] + 1, 9), gap)
            if tgt is None: continue
            tgt *= pacing
            g0, g1 = int((w["e"] - shift) * sr), int(words[i + 1]["s"] * sr)
            if g1 - g0 < int(0.03 * sr): continue
            # the quiet stretch actually present between the two words
            seg = level[g0:g1]; quiet = np.where(seg < 0.012)[0]
            if len(quiet) < int(0.02 * sr): continue
            q0, q1 = g0 + quiet[0], g0 + quiet[-1]
            delta = tgt - gap
            if abs(delta) < 0.03: continue
            if delta > 0:                           # lengthen: add silence at the quietest point
                cut = (q0 + q1) // 2
                pieces.append(audio[cursor:cut].copy()); pieces[-1][-fade:] *= np.linspace(1, 0, fade)[:, None]
                pieces.append(np.zeros((int(delta * sr), audio.shape[1])))
                cursor = cut
                head = audio[cursor:cursor + fade]; head *= np.linspace(0, 1, len(head))[:, None]
            else:                                   # shorten: remove from the middle of the quiet stretch
                room = (q1 - q0) / sr - 0.10
                take = min(-delta, max(0.0, room))
                if take < 0.03: continue
                mid = (q0 + q1) // 2; n = int(take * sr)
                pieces.append(audio[cursor:mid - n // 2].copy()); pieces[-1][-fade:] *= np.linspace(1, 0, fade)[:, None]
                cursor = mid - n // 2 + n
                head = audio[cursor:cursor + fade]; head *= np.linspace(0, 1, len(head))[:, None]
                delta = -take
            shift += delta
            report.append((w["raw"], gap, gap + delta))
        words[-1]["s"] += shift; words[-1]["e"] += shift
        pieces.append(audio[cursor:])
        audio = np.concatenate(pieces)
    write_wav(out / "voice.wav", audio, sr); raw_wav.unlink()
    dur = len(audio) / sr

    for w in words: w["s"], w["e"] = round(w["s"], 3), round(w["e"], 3)
    # caption groups: short, never crossing a sentence end
    caps, cur = [], []
    for i, w in enumerate(words):
        cur.append(i)
        chars = sum(len(words[k]["raw"]) + 1 for k in cur)
        end = re.search(CAPEND, w["raw"]); comma = w["raw"].endswith(COMMA)
        nxt = len(words[i + 1]["raw"]) if i + 1 < len(words) else 0
        if end or (comma and len(cur) >= 2) or len(cur) >= 4 or chars + nxt > 22:
            caps.append(cur); cur = []
    if cur: caps.append(cur)
    captions = []
    for k, g in enumerate(caps):
        s = words[g[0]]["s"]; e = words[g[-1]]["e"] + 0.4
        if k + 1 < len(caps): e = min(e, words[caps[k + 1][0]]["s"])
        captions.append({"start": round(s, 3), "end": round(max(e, s + 0.3), 3), "words": g})
    sentences, start = [], 0
    for i, w in enumerate(words):
        if re.search(END, w["raw"]) or i == len(words) - 1:
            sentences.append({"t": words[start]["s"], "end": w["e"], "text": " ".join(x["raw"] for x in words[start:i + 1])}); start = i + 1
    outw = [{"w": re.sub(r"[.,;:،؛]+$", "", w["raw"]), "s": w["s"], "e": w["e"]} for w in words]
    write_json(p / "cues.json", {"script": script_hash(script), "voice": voice, "rate": rate, "duration": round(dur, 3), "words": outw, "captions": captions, "sentences": sentences})

    print(f"voice {voice} {rate} · {dur:.1f}s · {len(words)} words · {len(words) / dur * 60:.0f} wpm · video ≈ {dur + 1.4:.1f}s")
    for s in sentences: print(f"{s['t']:6.2f}  {s['text']}")
    if report:
        print("pauses re-timed (after word: was → now, seconds):")
        print("  " + " · ".join(f"{r[0]} {r[1]:.2f}→{r[2]:.2f}" for r in report))
    if dur + 1.4 > 179: print("WARNING: longer than 3 minutes, so YouTube will not treat it as a Short")
    elif dur + 1.4 > 60: print("NOTE: over 60s. Fine for Shorts (limit 3 min), but retention usually falls with length")

main()
