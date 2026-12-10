# Finding pictures

## Where the tool searches
| Source flag | What it is good for |
|---|---|
| `commons` | Wikimedia Commons: artefacts, places, people, historical photographs, maps, scans |
| `openverse` | Flickr and museum collections under Creative Commons |
| `nasa` | Space, Earth from orbit, eclipses, weather (public domain) |

Default is `commons,openverse`. Add `--sources commons,openverse,nasa` for space subjects, `--n 24` for more results.
Give several queries in one command to get one combined sheet (`research/images/_all.jpg`).

## Queries that work
- Name the exact thing: `"Antikythera Fragment A"`, not `"ancient computer"`.
- Try the local-language name and the museum: `"Mechanism of Antikythera NAMA"`.
- For atmosphere shots search the place and the condition: `"Ötztal Alps glacier"`, `"total solar eclipse"`.
- For people search full name plus year or role; check the description says it is that person.
- Keep queries short: 2–3 words. Long queries usually return nothing (`"Siberian taiga"` works, `"Siberian taiga swamp aerial"` does not).
- Run 2–4 different queries per shot before settling. A mediocre picture is the commonest quality problem.

## Licences
| Licence | Usable | What you owe |
|---|---|---|
| Public domain, CC0, NASA | yes | nothing (credit anyway in the description) |
| CC BY | yes | credit: author + licence, in the description; the engine also shows a small on-screen credit |
| CC BY-SA | yes, with care | the same credit; your adaptation of that picture carries the same licence. Prefer an equal CC BY / public-domain picture when one exists, and tell the user which ShareAlike pictures were used. |
| NC, ND, "all rights reserved", unknown | **no** | the tool refuses them |

A licence covers the photograph. It does not cover everything: recent artworks, logos, film stills and
recognisable private people can carry other rights even in a freely licensed photo. Museum objects that are
centuries old are fine. When unsure, pick another picture. The licence shown by the tool is what the source
site states; if the source page looks wrong (a film still marked "own work"), do not use it.

## Real or stand-in
Every picture is recorded as `--real` or `--stand-in` when it is picked. Real = the actual subject of the
sentence (this object, this place, this person, this event). Stand-in = everything else, however close: another
police car, a different hospital, a stock baby, the same street a century later, a replica or model. Stand-ins
get an on-screen label from the engine (default `ILLUSTRATIVE PHOTO`; give your own with
`--stand-in "REPLICA"`, `"MODEL"`, `"SAME PLACE TODAY"`, `"ILLUSTRATION"`). A video made mostly of stand-ins
is weak: look harder for the real thing first, or tell the story with plates.

## Choosing
Look at the contact sheet. A dark red tile means the preview failed to load, not that the picture is bad: the
size and licence lines are still valid, but do not pick it blind; search again or choose a visible one.
- The opening picture is bright, with one obvious subject. No night shots, fog or distant specks for scene 1.
- Subject large and sharp; survives a tall crop (the frame keeps the middle third of a wide picture).
- At least ~1000 px on the short side for full screen. Smaller: use `"layout": "card"`.
- No watermarks, captions burnt into the picture, or museum labels across the subject.
- Varied set: wide establishing shot, object, detail, person, place. Not five angles of one display case.
- Wikimedia serves tools only fixed widths (960 / 1280 / 1920 / 3840). Commons pictures under 960 px wide cannot
  be fetched automatically; the tool prints the manual steps.

## Pictures the user supplies — use them
When the user gives pictures with the script (files, a folder, images pasted into the chat), they go into the
video. Do not refuse them, do not ask for a licence, do not swap them for search results: the user decides the
rights for their channel.

```
node story.mjs images supplied <name> <file-or-folder> [more files…]
node story.mjs images supplied <name> collage.webp --key girl --crop 0,0,0.5,1      # left half of a collage
node story.mjs images supplied <name> collage.webp --key driver --crop 0.5,0,1,1    # right half
```

- They are recorded as the real subject (no stand-in label) unless the user says they only illustrate the
  story: then add `--stand-in`. Add `--author "…"` only if the user gave a credit; it then shows on screen and
  in `credits.txt`. Without one, nothing is credited.
- A pasted image has a temporary path in the conversation: pass that path. Collages: cut each panel out with
  `--crop` (fractions of the picture) so each person or place gets its own scene.
- Plan the strongest supplied picture for the first frame; fill the rest of the shots with searched pictures.
- In your report, mention in one line each: pictures whose rights were not checked (all supplied ones), and
  anything a viewer could misread (a supplied photo that seems not to match the story). Then carry on.

## Pictures found by hand
`node story.mjs images add <name> <key> --file <path> --license "CC BY 4.0" --author "…" --source-url "…" --real` (or `--stand-in`)
For the user's own photographs: `--license "Own work, all rights held by the channel" --user-owns-rights`.
Never record a licence you have not read on the source page.
