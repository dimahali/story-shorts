# story-shorts — instructions for the coding agent

You are making a finished vertical video (YouTube Short, 9:16, 30–60 s) from a script or a topic: one continuous
narration, real photographs with slow camera moves, headlines / stamps / counters that land on the spoken word,
word-by-word captions, music, sound effects, credits. The video is described by data (`story.json`), not
hand-written code, so every script goes through the same tested path.

Everything is run with one command that behaves the same on Windows, macOS and Linux:

```
node story.mjs <command>
```

Run it from the repository folder. If any command says the folder is not set up, run `node story.mjs setup` once
(it needs Node.js 18+ and Python 3.9+ already installed; everything else it installs locally).

## Before the first video
Run `node story.mjs doctor`. If any line is marked ✗, run `node story.mjs setup` (a few minutes, needs internet),
then `doctor` again. Do not install tools system-wide or work around a failed setup: show the user the output.

How long commands take, so you can set timeouts: `narrate` 10–40 s, `images search` 10–60 s, `check` about 30 s,
`build` 2–6 minutes for a 40–60 s video. Give `build` a timeout of at least 10 minutes, or run it in the
background and read `projects/<name>/out/build.log` when it ends; the last lines hold the result.

## The files of one video — `projects/<name>/`

| File | Written by | What it is |
|---|---|---|
| `narration.txt` | you | The exact words spoken, with blank lines and `[pause]` marks. Nothing else. |
| `research/facts.md` | you | Every claim in the script, its verdict, its source. |
| `img/*.jpg`, `img/credits.json` | `images` command | The pictures and their licence records. |
| `cues.json`, `out/voice.wav` | `narrate` command | Narration audio and the time of every word. |
| `story.json` | you | Scenes and overlays, pinned to phrases of the narration. |
| `custom.js` | you, rarely | Hand-drawn scenes (maps, diagrams). See `references/custom-scenes.md`. |
| `out/*.mp4`, `review.jpg`, `thumbnail.jpg`, `credits.txt` | `build` command | The result. |
| `upload.md` | you | Title, description (with credits), pinned comment. |

`index.html` and `kit/` inside a project are generated: never edit them. A complete worked example is
`projects/pompeii-casts/`.

## Workflow — do every step, in order

### 1. Start the project
`node story.mjs new <short-name> --title "…" [--language en|hi|ur] [--voice NAME]`, then put the script in
`projects/<short-name>/narration.txt`. For Hindi or Urdu see "Hindi and Urdu" in `references/scripting.md`.
If the user gave only a topic, research first (step 2), then write the script using `references/scripting.md`.
**Pictures given with the script** (files, a folder, images pasted into the chat) go in right away, before any
search: `node story.mjs images supplied <short-name> <file-or-folder> …` (collages: one `--crop` per panel).
They are used as given, without a licence check: the rights are the user's decision. See `references/images.md`.

### 2. Fact-check the script — before anything is recorded
Read `references/scripting.md` (section "Accuracy"). For every factual claim (dates, numbers, names, "first",
"oldest", "only", causes) search the web and find a reliable source: museum, university, journal, encyclopedia,
major news. Fill `research/facts.md`: claim · verdict (correct / corrected / uncertain / removed) · the full
link (`https://…`) of the page you opened. A publication name without a link is not a source: `check` and
`build` stop if the table is empty or holds no links.
- The story itself cannot be confirmed (a viral post with no named people, place or date)? Stop and tell the
  user before recording anything. Go on only if they agree; then the narration says it is unconfirmed, and
  `story.json` gets `"notice": "UNVERIFIED STORY"`, which the engine keeps on screen for the whole video.
- Wrong claim: fix the wording. Disputed or unknown: say so in the script ("probably", "one theory") or cut it.
- Never invent a number, a quote or a detail to make the story better.
- Tell the user about every change to their words, with the reason. Small fixes: make them and report.
  Changes to the story's point: ask first.
- No web access in this session? Say so, mark every claim "unchecked" in `facts.md`, and tell the user the
  video must not be published until someone checks them.

### 3. Write the hook, then tighten the script
The hook decides whether the video is watched at all (Shorts are ranked on viewers who stay instead of
swiping; aim for 70%+). Read "The hook decides everything" in `references/scripting.md`, write **three**
hooks, keep the strongest (finished by ~3 s, no greeting / background / disclaimer first), and list the other
two in your report. Then: short spoken sentences, a new beat every 2–3 s, framing lines only after the hook,
the payoff in the last 5 s and a last line that loops to the first, 80–130 words (30–50 s). Mark the delivery: a blank line between thoughts, `[pause]` before a reveal or after a
question. Write numbers the way they should be SHOWN ("5,300 years"); fix odd pronunciations with `"pronounce"`
in story.json.

### 4. Record the narration
`node story.mjs narrate <name>` prints each sentence with its start time: this is the timeline you cut to. It also
re-times every pause by meaning (quick between list items, held before a punch line, longer at a blank line) and
prints what it changed; the longest pauses should sit where the story turns. Changing `narration.txt` later means
running this again (the build refuses stale timings).

### 5. Plan the shots
One picture idea per sentence or clause; a new scene every 2.5–6 s; never one still for more than ~8 s without
an overlay landing. The picture must show what the words say at that moment; if no honest picture exists, plan a
`plate` or `custom` scene instead of a loosely related photo. Order of preference: a photo of the actual
subject → a clearly related stand-in → a `plate` with a headline or counter. Generic stock (handshakes, office
meetings, a random car) is the last resort and never opens the video.

### 6. Find and choose pictures
Read `references/images.md`. Pictures the user supplied are already in (step 1): build around them, and give
the strongest one the first frame. Search only for the shots still missing, all in ONE command so one look covers everything:

```
node story.mjs images search <name> "exact subject" "person name" "place" "mood or stand-in"
```

Keep each query to 2–3 words. Open the contact sheet it prints (`research/images/_all.jpg`) **and look at it**. Choose by eye (sharp, subject
clear, survives a tall crop, ≥1000 px on the short side), then for each shot:
`node story.mjs images pick <name> "<same query>" <number> <short-key> --real` or `… --stand-in`.

`--real` means the picture shows the actual person, place, object or event the script names. Anything else is
`--stand-in` (stock photo, similar place, another vehicle, a replica: `--stand-in "REPLICA"`), and the engine
then labels every scene that uses it; do not add your own "illustrative" chips. Read the source title the
command prints: a photo titled "a hospital in the United States" is not the named hospital. When unsure,
it is a stand-in. Change a mark later with `node story.mjs images mark <name> <key> --real | --stand-in`.
Only pictures recorded in `img/credits.json` can be used; the build stops otherwise. Finish with
`node story.mjs images list <name>` and look at `img/_sheet.jpg`: is every picture really what its scene claims?
If you cannot view images in this session, tell the user: picture choice will be made from titles and
descriptions only, and they must check `img/_sheet.jpg` themselves.

### 7. Write `story.json`
Read `references/story-schema.md`. Scenes start on a phrase (`"at": "Then X-rays"`); overlays land on the word
they show. Keep on-screen text to 1–4 words, capitals. Prefer what the captions cannot show: the number, the
name, the date, the verdict. On-screen text states nothing that is not in the narration and in `facts.md`; a
place or person label on a picture must be true of that picture. Give the first 3 seconds the brightest,
clearest picture and a headline. Leave `audio` out of `story.json` unless the user asks for louder or quieter
sound; write `custom.js` only for a scene `story.json` really uses.

### 8. Check, look, fix — repeat until clean
`node story.mjs check <name>` (about 30 s). It prints the resolved timeline, stops on wrong phrases / missing
pictures / text collisions, and writes `out/preview.jpg`. Open the preview and judge every frame with
`references/quality.md`. Fix `story.json`, run again. Every `WARNING` line is either fixed or named, with the
reason it stays, in your final report.

### 9. Render and inspect
`node story.mjs build <name>` (2–6 minutes; see the timeout note above). It must end with `"ok": true`;
if it lists `problems`, fix them and build again. Open `out/review.jpg` and check it against `references/quality.md` again.

### 10. Write `upload.md`
Title (≤ 60 characters, the hook, no promise the video does not keep), description (2–3 lines, then the contents
of `out/credits.txt`, then 3–5 hashtags incl. #shorts), a pinned comment that asks a question. The credits in the
description are a licence requirement, not decoration.

### 11. Report honestly
Give the user: the MP4 path, the hook you chose and the two alternatives, what was changed in their script and why, each "uncertain" or "unchecked" fact, each
picture that is a stand-in, any ShareAlike pictures used, the supplied pictures (rights not checked by you), and the limits of your own check: you inspected still
frames and loudness numbers; you did not watch playback or listen to the voice. Ask them to watch it once before
uploading. Never upload, schedule or publish anything yourself unless asked.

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
- No invented facts or statistics. Uncertainty is stated, not hidden.
- Do not copy another creator's script or structure; write it fresh.
- AI-generated or altered "realistic" imagery must be labelled on screen, and the upload needs the platform's
  altered-content disclosure. This tool uses real photographs; say so if you ever step outside that.
- Do not edit files in `engine/`, `tools/` or `vendor/` to make one video work. Fix the project's own files.
  If a tool is genuinely broken, tell the user.

## Keep it cheap (tokens and time)
The scripts do the heavy work; your cost is reading, searching and looking at images. To keep it low:
- Read `AGENTS.md` once, and each file in `references/` only at the step that names it.
- Do not read `engine/`, `tools/` or `vendor/` source: the references document everything you need.
- One multi-query image search and one look at `_all.jpg`, not a search-and-look per shot. Add a second round
  only for shots that came back empty.
- Look at `out/preview.jpg` (one image) per check, and `out/review.jpg` once after the build. Do not open
  individual frames or the MP4.
- Fix everything you can see in a preview in one edit before checking again. Two or three check rounds is normal.
- Fact-check with a few broad searches that cover several claims each, not one search per claim.
- Command output is already summarised; do not re-run a command just to see its output again.
