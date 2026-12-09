#!/usr/bin/env python
"""Mix narration + music + room tone + sound effects for one story, mastered to -14 LUFS.

  python tools/mix.py --voice out/voice.wav --duration 41.8 --bgm docu_drone --events out/events.json --out out/mix.wav
                      [--bgm-gain 0.2] [--sfx-gain 1.0] [--room-tone 1.0] [--voice-room 1.0]

What makes it sound less synthetic than a plain voice-over-music mix:
  * the voice starts exactly at 0 so captions stay in sync;
  * a faint, slowly drifting room tone sits under everything, so pauses are never dead digital silence;
  * the music ducks quickly when the voice speaks and rises gently into every pause, more in long pauses;
  * a touch of small-room reflection takes the "inside the computer" dryness off the voice;
  * loudness is set with a two-pass linear gain, so nothing pumps."""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np
from scipy import signal
import wave
from _common import VENDOR
sys.path.insert(0, str(VENDOR / "core" / "audio"))
from synth_audio import SR, synth_bgm, synth_sfx, write_wav_stereo

def read_wav_stereo(path):
    """Any audio file -> float stereo at the mixer's sample rate."""
    with tempfile.TemporaryDirectory() as td:
        tmp = os.path.join(td, "in.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(path), "-ar", str(SR), "-ac", "2", "-c:a", "pcm_s16le", tmp], check=True)
        with wave.open(tmp, "rb") as wf:
            return np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64).reshape(-1, 2) / 32768.0

def smooth_follow(x, up_s, down_s, rate):
    """One-pole follower with separate rise and fall times, at control rate."""
    y = np.empty_like(x); v = x[0]
    ku, kd = np.exp(-1 / (up_s * rate)), np.exp(-1 / (down_s * rate))
    for i, t in enumerate(x):
        k = ku if t > v else kd
        v = k * v + (1 - k) * t; y[i] = v
    return y

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True); ap.add_argument("--duration", type=float, required=True)
    ap.add_argument("--bgm", default="docu_drone"); ap.add_argument("--bgm-gain", type=float, default=0.2); ap.add_argument("--sfx-gain", type=float, default=1.0)
    ap.add_argument("--events"); ap.add_argument("--out", required=True)
    ap.add_argument("--room-tone", type=float, default=1.0); ap.add_argument("--voice-room", type=float, default=1.0)
    a = ap.parse_args()
    n = int(a.duration * SR); rng = np.random.default_rng(1977)
    voice = np.zeros((n, 2)); v = read_wav_stereo(a.voice)[:n]; voice[:len(v)] = v

    # voice: remove rumble, add a breath of room
    b, c = signal.butter(2, 70 / (SR / 2), btype="high"); voice = signal.lfilter(b, c, voice, axis=0)
    if a.voice_room > 0:
        ir = np.zeros(int(0.16 * SR))
        for ms, g in ((11, 0.5), (17, 0.38), (23, 0.3), (31, 0.22), (43, 0.16)): ir[int(ms / 1000 * SR)] = g
        tail = rng.standard_normal(len(ir)) * np.exp(-np.arange(len(ir)) / (0.035 * SR)) * 0.05
        ir += tail; b2, c2 = signal.butter(1, 3500 / (SR / 2), btype="low"); ir = signal.lfilter(b2, c2, ir)
        wet = np.stack([signal.fftconvolve(voice[:, 0], ir)[:n], signal.fftconvolve(voice[:, 1], ir[::1] * 0.97)[:n]], axis=1)
        voice = voice + wet * 0.085 * a.voice_room

    # how "spoken" each moment is (0 = pause, 1 = voice), at 200 Hz
    CR = 200; hop = SR // CR
    lv = np.abs(voice).max(axis=1)[: (n // hop) * hop].reshape(-1, hop).max(axis=1)
    active = (lv > 0.02).astype(float)
    speak = smooth_follow(active, up_s=0.05, down_s=0.16, rate=CR)          # ducks fast, releases after ~0.2 s
    pause_len = np.zeros_like(active); run = 0
    for i, x in enumerate(active):
        run = 0 if x else run + 1; pause_len[i] = run / CR
    depth = np.clip(pause_len / 0.6, 0, 1)                                   # long pauses open the music further
    # music gain in dB: -11 under speech, up to -5 in short pauses, -2 in long ones and after the last word
    target_db = -11 * speak + (1 - speak) * (-5 + 3 * depth)
    music_db = smooth_follow(target_db, up_s=0.32, down_s=0.07, rate=CR)
    tt = np.arange(len(music_db)) / CR
    music_db += 1.1 * np.sin(2 * np.pi * 0.071 * tt + 1.3) + 0.6 * np.sin(2 * np.pi * 0.19 * tt)   # slow breathing
    env = np.interp(np.arange(n) / SR, tt, 10 ** (music_db / 20))

    master = voice * 0.95
    if a.bgm and a.bgm != "none":
        master += synth_bgm(a.bgm, a.duration)[:n] * a.bgm_gain * env[:, None]

    if a.room_tone > 0:                                                      # faint air, never constant
        tone = rng.standard_normal((n, 2))
        b3, c3 = signal.butter(1, 900 / (SR / 2), btype="low"); tone = signal.lfilter(b3, c3, tone, axis=0)
        b4, c4 = signal.butter(1, 90 / (SR / 2), btype="high"); tone = signal.lfilter(b4, c4, tone, axis=0)
        tone /= np.sqrt(np.mean(tone ** 2)) + 1e-9
        drift = np.interp(np.arange(n) / SR, np.arange(0, a.duration + 3, 1.7), 0.75 + 0.5 * rng.random(int((a.duration + 3) / 1.7) + 1))
        swell = np.interp(np.arange(n) / SR, tt, 1 + 0.3 * (1 - speak))      # a little more present in the gaps
        fade = np.minimum(1, np.minimum(np.arange(n), n - np.arange(n)) / (0.4 * SR))
        master += tone * (10 ** (-60 / 20)) * a.room_tone * (drift * swell * fade)[:, None]

    events = json.load(open(a.events, encoding="utf-8")) if a.events and os.path.exists(a.events) else []
    for i, ev in enumerate(events):
        clip = synth_sfx(ev["sfx"], seed=100 + i * 17, pan=float(ev.get("pan", (-0.25, 0.2, 0, 0.3, -0.15)[i % 5]))) * float(ev.get("gain", 0.7)) * 0.5 * a.sfx_gain
        s = max(0, int(float(ev["t"]) * SR)); m = min(len(clip), n - s)
        if m > 0: master[s:s + m] += clip[:m]

    peak = float(np.max(np.abs(master)))
    if peak > 0.96: master *= 0.92 / peak
    with tempfile.TemporaryDirectory() as td:
        pre = os.path.join(td, "pre.wav"); write_wav_stereo(pre, master)
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
        m = json.JSONDecoder().raw_decode(r.stderr[r.stderr.rindex("{"):])[0]
        af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
              f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", pre, "-af", af, "-ar", str(SR), "-ac", "2", a.out], check=True)
    gaps = int(((active[1:] == 0) & (active[:-1] == 1)).sum())
    print(json.dumps({"ok": True, "duration": a.duration, "bgm": a.bgm, "sfx": len(events),  "music_db_range": [round(float(music_db.min()), 1), round(float(music_db.max()), 1)]}))

main()
