# story-shorts

Turn a script into a finished vertical video: narration, real photographs with camera moves, on-screen
headlines timed to the voice, word-by-word captions, music, sound effects and picture credits.

You do not edit video. You give a script (or just a topic) to an AI coding agent such as Claude Code, Codex,
Antigravity, Cursor or Gemini CLI, and it runs the tools in this folder.

- Works on Windows, macOS and Linux
- No paid services or API keys
- Only uses pictures that are legal on a monetised channel (public domain, CC0, CC BY, CC BY-SA), and records the credit for each one
- Every fact in the script is logged with its source

## Install (once)

You need two things installed first:

1. **Node.js 18 or newer**: https://nodejs.org
2. **Python 3.9 or newer**: https://www.python.org/downloads/ (on Windows, tick "Add python.exe to PATH")

Then get this folder: either `git clone https://github.com/dimahali/story-shorts.git`, or on the GitHub page
press **Code → Download ZIP** and unpack it. Open a terminal in the folder (Windows: PowerShell or Command
Prompt both work) and run:

```
node story.mjs setup
```

Setup downloads everything else (a browser for rendering, ffmpeg, the Python packages). It takes a few minutes
and about 800 MB of disk. The packages go into this folder; the rendering browser goes into Playwright's own
cache folder in your user account. Nothing replaces or changes programs you already have.

Check that it works:

```
node story.mjs smoke
```

This renders the bundled example (music and effects, no voice, no internet needed) and should end with
"Smoke test passed". It takes two to five minutes.

## Make a video

Open the `story-shorts` folder in your AI coding agent and write, for example:

> Make a Short from this script. Keep my wording unless a fact is wrong.
>
> These are not statues. They were people. In 79 AD, Mount Vesuvius buried the Roman city of Pompeii ...

or just a topic:

> Make a 40-second Short about the Tunguska explosion of 1908. Write the script yourself.

The agent reads `AGENTS.md` and does the rest: checks the facts, writes three hooks and keeps the strongest,
shapes the script (hook, stakes, turn, payoff), records the narration, finds and downloads pictures, builds
the video and writes the upload text. In Claude Code you can also type `/story-short`.

If your agent does not pick up the instructions on its own, start your message with:
"Read AGENTS.md in this folder and follow it."

### What you can add to your request (all optional)

| You can say | Default |
|---|---|
| Length ("about 45 seconds") | 30–50 seconds (the hook is written first and checked) |
| "Do not change my wording" | wrong facts are fixed and every change is listed |
| Your own pictures (file paths, a folder, or images pasted into the chat) | used as given, no licence asked; the agent finds free-licence pictures for the remaining shots |
| Music: `docu_drone`, `minimal_pad`, `editorial_pulse`, `cyber_grid` | `docu_drone` |
| "Quieter music", "fewer sound effects", "no music" | soft music and effects under the voice |
| A different voice, e.g. "female voice" or `en-GB-RyanNeural` | `en-US-AndrewMultilingualNeural` (male) |
| "In Hindi" / "in Urdu" | English. Hindi and Urdu get a female voice by default, with captions and headlines in Devanagari / Urdu script |
| "Make an Urdu (or Hindi) version of this video" | a natural re-write by meaning, not a word-for-word translation, reusing the same pictures and checked facts |

You can shape the delivery in the script itself: a blank line starts a new thought, `[pause]` adds half a
second of silence, `[beat]` a full second.

### What you get

In `projects/<name>/`:

- `out/<name>-9x16.mp4`: the video, 1080×1920
- `out/thumbnail.jpg` and `out/review.jpg`: a cover frame and a 16-frame overview
- `upload.md`: title, description with picture credits, pinned comment
- `research/facts.md`: every claim in the script with its source

### Before you upload

1. Watch the video once with sound. The agent checks still frames and loudness; it cannot hear or watch.
2. Read `research/facts.md` and look for UNCERTAIN or UNCHECKED.
3. Paste the description from `upload.md` including the credits: crediting is a condition of the picture licences.

## Built-in safeguards
- **No sources, no video.** `check` and `build` stop unless `research/facts.md` lists the claims with links to the pages that confirm them.
- **Stand-in pictures are labelled automatically.** Each picture is recorded as real or stand-in when it is chosen; stand-ins carry an on-screen label the agent cannot forget or remove.
- **Unconfirmed stories say so.** `"notice": "UNVERIFIED STORY"` in `story.json` stays on screen for the whole video.
- **Hook and retention checks.** `check` measures when the first sentence ends (target: by 3 s), warm-up or
  disclaimer openings, the longest stretch with nothing new on screen, the length and the tail.
- **Script checks.** Sentences too long to follow, hype words ("incredible", "you won't believe"), a speaking
  rate that is too fast or too slow.
- **Language checks** for Hindi and Urdu: no English letters or mixed scripts on screen or in the narration,
  Urdu ک / ی instead of their Arabic look-alikes.
- **Number checks.** Every number spoken must have a sourced row in `research/facts.md`, and every number on
  screen must be spoken or sourced.
- **Layout checks.** Every box (stamps, labels, chips) is sized from the real letters, pictures fill the width
  between the headlines and the captions, and `check` stops if any text spills out of its box or touches a picture.
- **Warnings for weak videos:** dark opening picture, no opening headline, near-empty frames, slow pace, unmarked pictures, unconfirmed claims.

## What works well, and what does not

Good topics have real photographs: museum objects, places, space, historical people, animals, science.
Poor topics have none that are free to use: recent news, living celebrities, films, games, brands.

Known limits:

- The voice is a free synthetic voice. It is clear, with natural pacing, but it is not a human recording.
- The video is built from still photographs with camera moves, not video clips.
- The agent needs web access to check facts and must be able to look at images to choose good pictures.
- The narration uses Microsoft Edge's online read-aloud voices through the `edge-tts` package. This is an
  unofficial free service: it needs an internet connection and could change or stop working.
- Tested with English, Hindi and Urdu scripts. Other languages written in Latin letters should work with a
  matching voice; other alphabets (Arabic, Chinese, Bengali…) are not supported yet. Have a native speaker
  read Hindi and Urdu scripts once before publishing.
- Rendering a one-minute video takes a few minutes and is slower on old computers.
- Small pictures on Wikimedia Commons (under 960 px wide) cannot be fetched automatically.

## Doing it by hand

Everything the agent does is a plain command, so you can run or repeat any step yourself:

```
node story.mjs new my-video --title "My title"
node story.mjs narrate my-video
node story.mjs images search my-video "first subject" "second subject"
node story.mjs images pick my-video "first subject" 3 hero --real      # or --stand-in
node story.mjs check my-video
node story.mjs build my-video
node story.mjs new my-video-ur --from my-video --language ur           # an Urdu version (then translate)
```

`node story.mjs help` lists all commands. `node story.mjs doctor` checks the installation.
The format of `story.json` is described in `references/story-schema.md`; a full example is in
`projects/pompeii-casts/`.

## Troubleshooting

| Problem | Fix |
|---|---|
| `node` or `python` is not recognised | Install them (links above), close and reopen the terminal |
| Setup stops at "npm install failed" or "Browser download failed" | Run `node story.mjs setup` again; it continues where it stopped |
| Linux: the browser will not start | `npx playwright-core install-deps chromium` |
| "Voice service failed" | Check the internet connection and try again in a minute |
| `CERTIFICATE_VERIFY_FAILED` during `images` or `narrate` | Update the folder (`git pull`); proxy certificates named in `SSL_CERT_FILE` are trusted since December 2026. Still failing: run that one command in a normal terminal |
| "narration.txt changed after it was recorded" | `node story.mjs narrate <name>` |
| The agent's command times out during `build` | Ask it to allow 10 minutes, or run `node story.mjs build <name>` yourself |
| The video has no voice | The smoke test is silent by design. Run `narrate` and then `build` for that project |
| Anything else | `node story.mjs doctor` shows what is missing |

## Folder layout

```
AGENTS.md        the workflow the agent follows (the same text for every agent)
story.mjs        the one command
references/      script writing (hooks, structure, flow), Hindi/Urdu translation, pictures and licences, story.json format, quality checklist
engine/          the page that draws the video, and its typeface
tools/           narration, picture search, audio mix, build
vendor/          renderer parts from the MIT-licensed explainer-video project
projects/        one folder per video (yours are not committed to git)
```

## Credits and licences

- Code in this repository: MIT, see `LICENSE`.
- `vendor/explainer-video`: parts of [explainer-video](https://github.com/kaomei/explainer-video) by Crazy Mei, MIT. One change: text boxes for the layout check are measured as drawn (`core/runtime/stage.js`), so tall scripts are judged correctly.
- `engine/fonts`: Barlow Condensed by The Barlow Project Authors; Noto Sans Devanagari and Noto Nastaliq Urdu
  by the Noto Project Authors. All under the SIL Open Font License 1.1.
- Pictures in the example project: see `projects/pompeii-casts/img/credits.json`.
- Videos you make are yours. The pictures in them remain under their own licences: keep the credits.
