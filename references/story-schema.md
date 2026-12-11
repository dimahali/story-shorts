# story.json

```json
{
  "id": "antikythera-mechanism",            // also the MP4 name
  "title": "The 2,000-Year-Old Computer",
  "language": "en",                         // en | hi | ur — picks the default voice; Urdu is laid out right to left
  "voice": { "name": "en-US-AndrewMultilingualNeural", "rate": "+0%", "pacing": 1.0 },   // pacing scales every pause
  "pronounce": { "Ötzi": "Urtsi" },          // spoken that way, shown as written
  "notice": "UNVERIFIED STORY",              // only when the story cannot be confirmed: stays on screen throughout
  "bgm": "docu_drone",                       // docu_drone | minimal_pad | editorial_pulse | cyber_grid
  "palette": { "accent": "#FF3B30", "highlight": "#FFD400", "cool": "#BFE6FF" },
  "grade": "natural",                        // default grade for scenes that set none
  "thumbnailAt": { "at": "two thousand years old", "offset": 1.6 },
  "tail": 1.4,                               // seconds held after the last word
  "look": { "grain": 0.07, "vignette": 0.45, "drift": true, "progress": true, "fadeOut": 0.7 },
  "captions": { "size": 70 },                // or false to turn captions off
  "events": [ { "at": "a phrase", "sfx": "sub_drop", "gain": 0.8 } ],   // extra sounds
  "scenes": [ … ]
}
```

`audio` is left out unless the user asks for a different balance. Then:
`"audio": { "musicGain": 0.2, "sfxGain": 1, "roomTone": 1 }` — these are the defaults; `0.5` halves a layer, `0` removes it.

## Time: the `at` value (scenes, overlays, `until`, `strikeAt`, events)

| Form | Meaning |
|---|---|
| `"Then X-rays"` | when that phrase is spoken (searched from the start of the current scene onward; case and punctuation ignored) |
| `"the ice|2"` | the 2nd time the phrase is spoken after the scene start |
| `"+1.5"` | 1.5 s after the scene starts |
| `12.4` | absolute seconds |
| `{ "at": "who built it", "offset": -0.3 }` | any of the above, shifted |

Use phrases wherever possible: they survive re-recording. Use 2–4 words so the match is unique; write them as
in `narration.txt` (numbers as written there: "1901", "two thousand"). A phrase that is not found stops the build.
The first scene starts at 0 without `at`.

## Scene

```json
{ "at": "In 1901", "image": "statue",
  "layout": "photo",            // photo (full screen) | card (framed, on a blurred copy) | plate (dark grid, text only)
  "grade": "cold",              // natural cold warm noir faded dark blue xray red — or any CSS filter string
  "tint": ["#1a2a3a", 0.35, "soft-light"],
  "focus": [0.5, 0.42],         // the point of the picture that must stay in frame (x, y from 0 to 1)
  "move": { "from": { "zoom": 1.0 }, "to": { "zoom": 1.22 } },   // also dx, dy (pan, in picture fractions)
  "rotatePortrait": false,      // turn a wide picture 90° to fill the tall frame (bodies, towers, maps)
  "fx": ["scanline"],           // snow dust scanline frost grid
  "cut": "fade",                // fade | hard | flash
  "shade": [0.7, 0.8],          // darkness behind the top text / bottom captions
  "credit": true,               // force the on-screen credit on, or false to hide it
  "sfx": "shutter",             // sound on the cut; false for none; default whoosh
  "whole": true,                 // card only: show the whole picture, no cropping (documents, maps, signs)
  "label": "REPLICA",           // replaces the stand-in label text for this scene (stand-in pictures only);
                                // standard labels are shown in Hindi / Urdu automatically in those videos
  "custom": "drawMap",          // a function exported by custom.js draws this scene instead
  "overlays": [ … ] }
```

- A tall frame shows only the middle ~32% of a wide photo. Set `focus` on the subject, or use `card`.
- `card` is for pictures under ~1080 px on the short side, documents, portraits and anything that must be seen
  whole. The card fills the full width between the last text row and the captions. A wide picture may lose up
  to a fifth at the sides to fill the space (`focus` picks what stays; `"whole": true` shows a document or map
  uncropped). A tall picture (a person) is never trimmed at the top or bottom, and its zoom keeps the head in.
  Keep card scenes to one or two text rows: more rows make the picture shorter.
- `xray`, `blue`, `noir` change what the picture claims. An X-ray *look* on an ordinary photo must be labelled
  as an illustration (a kicker chip is enough).
- A picture picked with `--stand-in` shows its label at the bottom left in every scene; you cannot switch it off.
- `plate` scenes put their text rows at mid-screen. Give a plate a headline, counter or checklist, not just chips.
- Without `move`, scenes alternate push-in, pull-out and pans automatically.

## Overlays

Text sits in rows under the top of the frame: `-1` (small kicker line), `0` (main), `1`, `2`, `3`, `4`.
An overlay stays until the next overlay in the same row starts, until its `until`, or until the scene ends.
A kicker hides automatically when a stamp lands in row 0. Text is shrunk to fit the safe width; if it becomes
small, shorten it.

| type | fields | use |
|---|---|---|
| `headline` | `text`, `row`, `color` (palette name or hex), `size`, `punch` (pop in), `strikeAt` | the one idea of the moment, 1–4 words |
| `chip` | `text`, `row`, `dot` (colour) | a label, place, date, source |
| `stamp` | `text`, `row`, `color`, `rot`, `strikeAt` | a verdict or reveal; lands with an impact sound. One or two per video. |
| `counter` | `from`, `to`, `dur`, `text` (after the number), `prefix`, `suffix`, `format` (`number` / `plain` / `year`), `row` | a number growing; `year` shows BC for negative values |
| `checklist` | `items: [{ "text", "at" }]`, `row` (first row), `size` | a list that fills in as it is spoken, one row each |
| `pin` | `x`, `y` (position on the picture, 0–1), `label`, `color`, `radius`, `ring` | points at a detail; follows the camera move |

Common fields: `at`, `until`, `dy` (nudge in pixels), `pos: "middle"` (place the rows at mid-screen),
`sfx` (a sound name, or `false`).

Automatic sounds: stamp → impact, counter → riser, checklist → pop, pin → radar ping, scene cut → soft whoosh.
Headlines and chips are silent unless you give them `"sfx"`. Automatic sounds closer than 1 s to the previous
one are dropped, so the bed never gets busy. Available names: whoosh, chime, data_tick, glitch, pop, radar_ping, riser, shutter, click,
keystroke, marker, paper_flip, sub_drop, impact.

## A complete, working example
`projects/pompeii-casts/story.json`
