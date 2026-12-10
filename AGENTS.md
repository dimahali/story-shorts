# story-shorts — instructions for the coding agent

You are making a finished vertical video (YouTube Short, 9:16, 30–50 s) from a script, a story or a topic:
one continuous narration, real photographs with slow camera moves, headlines / stamps / counters that land on
the spoken word, word-by-word captions, music, sound effects, credits. The video is described by data
(`story.json`), not hand-written code, so every video goes through the same tested path.

**What "done" means:** a video whose first 3 seconds make a stranger stop scrolling, whose every fact is
sourced, whose pictures show what the words say, and whose `check` and `build` end clean. This file is the
whole procedure. Follow every step in order; do not skip the checks because a video "looks fine".

Everything runs through one command that behaves the same on Windows, macOS and Linux:

```
node story.mjs <command>
```

Run it from the repository folder. If any command says the folder is not set up, run `node story.mjs setup`
once (it needs Node.js 18+ and Python 3.9+ already installed; everything else it installs locally).

## Before the first video
Run `node story.mjs doctor`. If any line is marked ✗, run `node story.mjs setup` (a few minutes, needs
internet), then `doctor` again. Do not install tools system-wide or work around a failed setup: show the user
the output.

How long commands take, so you can set timeouts: `narrate` 10–40 s, `images search` 10–60 s, `check` about
30 s, `build` 2–6 minutes. Give `build` a timeout of at least 10 minutes, or run it in the background and read
`projects/<name>/out/build.log` when it ends; the last lines hold the result.

## The files of one video — `projects/<name>/`

| File | Written by | What it is |
|---|---|---|
| `narration.txt` | you | The exact words spoken, with blank lines and `[pause]` marks. Nothing else. |
| `research/facts.md` | you | Every claim in the script, its verdict, its full source link; the three hooks. |
| `img/*.jpg`, `img/credits.json` | `images` command | The pictures and their licence records. |
| `cues.json`, `out/voice.wav` | `narrate` command | Narration audio and the time of every word. |
| `story.json` | you | Scenes and overlays, pinned to phrases of the narration. |
| `custom.js` | you, rarely | Hand-drawn scenes (maps, diagrams). See `references/custom-scenes.md`. |
| `out/*.mp4`, `review.jpg`, `thumbnail.jpg`, `credits.txt` | `build` command | The result. |
| `upload.md` | you | Title, description (with credits), pinned comment. |

`index.html` and `kit/` inside a project are generated: never edit them. A complete worked example is
`projects/pompeii-casts/`.

## Workflow — do every step, in order

### 0. Read the request
Note what the user gave and asked for: a finished script (keep their wording), a raw story (Quora, Reddit, a
post: you shape it), or only a topic (you research and write); pictures; the language (English, Hindi,
Urdu); a version in another language of a video or script ("make this in Urdu too"); a voice ("female
voice"); a length. Anything not stated takes the default: English, male voice,
30–50 s. Do not ask questions the defaults answer. Ask only when the story's core cannot be confirmed (step 2).

### 1. Start the project
`node story.mjs new <short-name> --title "…" [--language en|hi|ur] [--voice NAME]`.
**A Hindi or Urdu version of a finished video:** `node story.mjs new <name>-ur --from <name> --language ur`
(or `-hi` / `hi`): it copies the pictures, credits, fact check and scene plan and lists everything to
translate in `research/translation.md`. Then follow `references/translation.md` instead of steps 2, 5 and 6.
Several languages are asked for? Make the first version completely, then one `--from` version per language.
**Pictures given with the request** (files, a folder, images pasted into the chat) go in right away, before
any search: `node story.mjs images supplied <short-name> <file-or-folder> …` (collages: one `--crop` per
panel). They are used as given, without a licence check: the rights are the user's decision. See
`references/images.md`.

### 2. Fact-check — before anything is written or recorded
Read `references/scripting.md` section 7 ("Accuracy"). For every factual claim (dates, numbers, names, ages,
"first", "oldest", "only", causes, quotes) search the web and open a reliable source: museum, university,
journal, encyclopedia, major news. Fill `research/facts.md`: claim · verdict (correct / corrected /
uncertain / removed) · the full link (`https://…`) of the page you opened. Use a few broad searches that
cover several claims each.
- **Every number** in the script must appear in a facts.md row: `check` warns about any that does not.
- **The story itself cannot be confirmed** (a viral post with no named people, place or date, or no coverage
  anywhere)? Tell the user what you found, in two or three lines, before recording, and go on only if they
  agree. Then `story.json` gets `"notice": "UNVERIFIED STORY"` (on screen throughout), the narration
  attributes it inside the story ("her husband says…"), and upload.md does not use #truestory.
  Do not add a separate spoken disclaimer sentence: it kills the video, and the notice already says it.
- Wrong claim: fix the wording. Disputed or unknown: say so in plain words ("about", "one account says") or
  cut it. Never invent a number, a quote or a detail to make the story better.
- No web access in this session? Say so, mark every claim "unchecked", and tell the user the video must not
  be published until someone checks them.

### 3. Write the script — the most important step
Read all of `references/scripting.md` and follow its order: the one thing the viewer will repeat → **three
hooks** (keep the strongest; log all three in facts.md) → the spine (hook, stakes, one line of context,
escalation joined by "so"/"but", the turn, the payoff, a loop line) → the draft → the read-aloud pass → its
**final checklist** (section 9). 80–130 words, 30–50 s. Numbers as digits.
- The user wrote a finished script: keep their wording; fix only what is wrong or what breaks the hook
  (a greeting, a slow first line), and report each change with the reason.
- A raw story: you write the script from it, keeping its meaning and its best lines.
- Put the script in `projects/<name>/narration.txt`: the spoken words only, blank lines between thoughts,
  `[pause]` before a reveal.
- **Hindi or Urdu** (written directly or translated from English): also read `references/translation.md`.
  Never translate word for word: understand each line's meaning and job, write it as a native storyteller
  would say it, keep names and everyday loanwords, back-translate to check nothing changed.

### 4. Record the narration
`node story.mjs narrate <name>` prints each sentence with its start time: this is the timeline you cut to.
It also re-times every pause by meaning and prints what it changed. Read the times:
- The first sentence must end by ~3 s. If not, shorten the hook and narrate again (cheap: seconds).
- Over 50 s? Cut a beat now, not after the pictures are placed.
Changing `narration.txt` later means running `narrate` again (the build refuses stale timings).

### 5. Plan the shots
One picture idea per sentence or clause; a new scene every 2.5–6 s and something new on screen every
2–3 s. The picture must show what the words say at that moment; if no honest picture exists, use a `plate`
(text on a dark grid) or a `custom` scene instead of a loosely related photo. Order of preference: a photo of
the actual subject → a clearly related stand-in → a plate with a headline or counter. Generic stock
(handshakes, offices, a random car) is the last resort and never opens the video.
**The first frame is the hook in pictures:** the brightest, most striking image, with the hook as a 1–4 word
headline on screen by 0.5 s.

### 6. Find and choose pictures
Read `references/images.md`. Supplied pictures are already in (step 1): build around them, and give the
strongest one the first frame. Search only for the shots still missing, all in ONE command:

```
node story.mjs images search <name> "exact subject" "person name" "place" "mood or stand-in"
```

Keep each query to 2–3 words. Open the contact sheet it prints (`research/images/_all.jpg`) **and look at
it**. Choose by eye (sharp, subject clear, survives a tall crop, ≥1000 px on the short side), then for each
shot: `node story.mjs images pick <name> "<same query>" <number> <short-key> --real` or `… --stand-in`.
- `--real` means the picture shows the actual person, place, object or event the script names. Anything else
  is `--stand-in` (stock, a similar place, a replica: `--stand-in "REPLICA"`); the engine then labels it on
  screen. Do not add your own "illustrative" chips. Read the source title the command prints. When unsure,
  it is a stand-in. Change a mark later with `node story.mjs images mark <name> <key> --real | --stand-in`.
- Only pictures recorded in `img/credits.json` can be used; the build stops otherwise.
- Finish with `node story.mjs images list <name>` and look at `img/_sheet.jpg`: is every picture really what
  its scene claims? If you cannot view images in this session, say so: the user must check `_sheet.jpg`.

### 7. Write `story.json`
Read `references/story-schema.md`. Scenes start on a phrase (`"at": "Then X-rays"`); overlays land on the
word they show. On-screen text: 1–4 words (Urdu 1–3), capitals for English. Prefer what captions cannot
show: the number, the name, the date, the verdict. On-screen text states nothing that is not spoken or in
`facts.md` (`check` warns about numbers that are neither). A place or person label on a picture must be true
of that picture. Leave `audio` out unless the user asks for louder or quieter sound; write `custom.js` only
for a scene `story.json` really uses.
Layouts: `photo` (full screen) for pictures ≥ 1080 px on the short side; `card` for smaller ones, documents and
portraits: the card fills the width between the text and the captions, so give card scenes 1–2 text rows. Never
size or nudge text by hand to dodge a picture: the engine measures every letter, and `check` stops if text
spills out of its box or touches a picture.

### 8. Check, look, fix — repeat until clean
`node story.mjs check <name>` (about 30 s). It stops on wrong phrases, missing pictures, text collisions,
and text that spills out of its box or touches a picture. It writes `out/preview.jpg` and prints two summary lines:

```
HOOK    first sentence 0.1–2.4s · first big text 0.1s · longest quiet stretch 2.8s · length 46s
SCRIPT  106 words · 145 wpm · longest sentence 5.4s · numbers sourced 8/8
```

Then `WARNING` lines: `HOOK` (slow or warm-up opening, framing too early), `RETENTION` (nothing new on screen
for > 4.5 s, too long, long tail), `SCRIPT` (long sentence, hype words, speaking rate), `ACCURACY` (a number
without a source), `LANGUAGE` (English letters or the wrong script in a Hindi/Urdu video, Arabic ك/ي in
Urdu), `SCREEN` (on-screen text too long to read), dark scenes, unconfirmed claims. Open the preview and judge every frame with
`references/quality.md`. Fix everything you can see in one edit, run again. Two or three rounds is normal.
Every `WARNING` is fixed, or named in the report with the reason it stays.

### 9. Render and inspect
`node story.mjs build <name>` (2–6 minutes; see the timeout note). It must end with `"ok": true`; if it
lists `problems`, fix them and build again. Open `out/review.jpg` and check it against
`references/quality.md` once more.

### 10. Write `upload.md`
- **Title** ≤ 60 characters: the hook's promise, not its answer; no claim the video does not keep.
- **Description:** 2–3 lines that add one fact not in the video, then the contents of `out/credits.txt`, then
  3–5 hashtags incl. #shorts (#truestory only for confirmed stories).
- **Pinned comment:** a question viewers can answer from their own life.
- The credits in the description are a licence requirement, not decoration.

### 11. Report honestly
Give the user, briefly: the MP4 path; the hook you chose and the two alternatives; what you changed in their
script and why; each "uncertain" or "unchecked" fact; each stand-in picture and any ShareAlike pictures; the
supplied pictures (rights not checked by you); any warning left, with its reason; names to listen for; and the
limits of your own check (you inspected still frames and loudness numbers, you did not watch playback or
listen to the voice; Hindi/Urdu wording should be read once by a native speaker). Ask them to watch it once
before uploading. Never upload, schedule or publish anything yourself unless asked.

## When something goes wrong

| Message | What to do |
|---|---|
| `phrase '…' not in narration after 12.3s` | The phrase is not spoken after that scene starts: copy it exactly from narration.txt, pick a later phrase, or `"the ice|2"` for a repeat. Hindi/Urdu word order differs from English: re-order the scenes to follow the narration. |
| `Text collision` / layout stop | Fewer rows on that scene, shorter text, or move an overlay to another row. Urdu: at most three rows. |
| `text does not fit: … touches the picture` / `… spills out of its box` | The engine sizes every box and gap from the real letters, so this means too much on one scene: fewer rows above a `card`, a shorter headline, or a `plate` instead. Never fix it with `dy`. |
| `narration.txt changed after it was recorded` | Run `narrate` again. |
| `HOOK: the first sentence runs until …` | Shorten the hook (4–12 words), move the rest into sentence two, narrate again. |
| `RETENTION: nothing new appears on screen for …` | Add an overlay (chip, headline, counter) or split the scene. |
| `SCRIPT: the sentence at … runs …` | Split it into two sentences, narrate again. |
| `ACCURACY: … has no row` / `… neither spoken nor in facts.md` | Add the sourced row to facts.md, or remove the number. |
| `LANGUAGE: …` | Translate the text or write the loanword in the narration's script; replace ك ي with ک ی. |
| `SCREEN: on-screen text too long …` | Headlines and stamps 1–4 words (Urdu 1–3), chips up to 6. |
| `scene N is very dark` | A lighter `grade`, lower `"shade"`, or another picture. |
| Image search returns nothing / connection errors | Shorter queries (2–3 words), another wording, `--sources openverse`. Retry once; then use a plate. |
| `build` takes long | Normal: 2–6 minutes. Run it in the background and read `out/build.log`. |
| Anything in `engine/`, `tools/` or `vendor/` looks broken | Do not patch it for one video. Tell the user what failed, with the output. |

## Rules that do not bend
- Pictures **you** find: no picture without a licence record. No NonCommercial / NoDerivatives pictures. No
  image-search grabs, no stock-site previews, no screenshots of films or other people's videos.
- Pictures **the user supplies** are used as given, recorded with `images supplied`. Never refuse or replace
  them over licence or credit; the user knows what they are doing. If one looks unrelated to the story, say so
  in one line of the report, and still use it unless the user says otherwise.
- Real people you choose pictures for: only pictures that are clearly of that person, and nothing that puts
  them in a false light. A story about a named private person (above all a child or a patient) gets no
  searched stand-in person shown as them: show places and objects, a text plate, or the user's own pictures.
- A picture is never labelled with a place, person or date its source does not state.
- No invented facts, numbers, quotes or statistics. Uncertainty is stated, not hidden.
- Do not copy another creator's script or structure; write it fresh.
- AI-generated or altered "realistic" imagery must be labelled on screen, and the upload needs the
  platform's altered-content disclosure. This tool uses real photographs; say so if you ever step outside it.
- Do not edit files in `engine/`, `tools/` or `vendor/` to make one video work. Fix the project's own files.

## Keep it cheap (tokens and time)
- Read `AGENTS.md` once, and each file in `references/` only at the step that names it.
- Do not read `engine/`, `tools/` or `vendor/` source: the references document everything you need.
- One multi-query image search and one look at `_all.jpg`, not a search per shot. A second round only for
  shots that came back empty.
- Look at `out/preview.jpg` (one image) per check and `out/review.jpg` once after the build. Do not open
  individual frames or the MP4.
- Fact-check with a few broad searches that cover several claims each.
- Command output is already summarised; do not re-run a command just to see its output again.
