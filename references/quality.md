# Quality check — preview.jpg and review.jpg

Open the sheet and go through every frame. Fix anything that fails, then check again.

**First 3 seconds (the hook — see references/scripting.md)**
- Strongest picture of the video, bright, subject obvious at phone size, a headline on screen by 0.5 s.
- The hook sentence is finished by ~3 s; no greeting, background or disclaimer before it.
- No `HOOK`, `RETENTION`, `SCRIPT`, `ACCURACY`, `LANGUAGE` or `SCREEN` warnings left from `check` (or each named in the report).
- The headline on the first frame says the hook in 1–4 words, not the title.
- A viewer with the sound off understands what the video is about from this frame alone.

**Every scene**
- The picture shows what the caption under it is saying. No "close enough" pictures.
- Subject is in frame (not cropped at the forehead, not hidden behind text). Fix with `focus` or `card`.
- Top text is readable against the picture. If not: `"shade": [0.85, 0.8]`, a darker grade, or shorter text.
- Headline is 1–4 words and adds something the caption does not.
- Nothing overlaps: headline / chips / stamp / captions / credit. Every letter sits inside its box (stamps,
  chips, labels), and no text touches a picture card. `check` stops on both; look anyway at Hindi and Urdu frames.
- A card picture fills the width and is the largest thing on screen; a small picture in a big empty frame is a
  fail: use fewer text rows on that scene or find a larger picture for a full-screen `photo`.
- Not too dark, not blown out; the grade suits the mood and does not mislead.
- Every picture that is not the actual subject carries the engine's stand-in label (bottom left). A missing
  label means the picture was marked `--real` wrongly: fix it with `images mark`.
- No frame is mostly empty: a plate holds a headline, counter or checklist at mid-screen, not two small labels.
- Labels with a place, name or date are true of the picture they sit on.

**Script (re-read narration.txt once against the timeline)**
- Every sentence passes "so" / "but" to the next; nothing reads as a list of events.
- The payoff lands in the last 5–8 s and answers the hook's question; the last line loops or asks.
- Every number on screen equals the spoken one and its facts.md row (`numbers sourced N/N` in `check`).

**Hindi and Urdu**
- Text is in the narration's script, every word whole (no letters split apart), nothing clipped at the top.
- Urdu: numbers sit on the right of their words ("22 سال"), captions read right to left, at most three rows.

**Rhythm**
- A cut or a new overlay every 2–3 s, never more than 4.5 s without one. No scene under 1.2 s. Build warnings about long or short scenes fixed.
- Overlays land on their word (compare the timeline print-out with the sentence times from the `narrate` command).
- At most two stamps; counters only for numbers that matter.

**Ending**
- Last frame holds the question or payoff; not a blank or half-faded text.

**Build output**
- Every `WARNING` from `check` is fixed, or explained in the report.
- `"ok": true`, 1080×1920, loudness near -14 LUFS, no silent stretches, no warnings left unexplained.
- `out/credits.txt` lists every picture; it is pasted into `upload.md`.

**What this check cannot do**
Still frames do not show motion feel, and nothing here listens to the voice. Say so in the report, and name
any word you suspect the voice may mispronounce so the user can listen for it.
