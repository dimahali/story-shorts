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

## Choosing
Look at the contact sheet. A dark red tile means the preview failed to load, not that the picture is bad: the
size and licence lines are still valid, but do not pick it blind; search again or choose a visible one.
- Subject large and sharp; survives a tall crop (the frame keeps the middle third of a wide picture).
- At least ~1000 px on the short side for full screen. Smaller: use `"layout": "card"`.
- No watermarks, captions burnt into the picture, or museum labels across the subject.
- Varied set: wide establishing shot, object, detail, person, place. Not five angles of one display case.
- Wikimedia serves tools only fixed widths (960 / 1280 / 1920 / 3840). Commons pictures under 960 px wide cannot
  be fetched automatically; the tool prints the manual steps.

## Pictures from the user or found by hand
`node story.mjs images add <name> <key> --file <path> --license "CC BY 4.0" --author "…" --source-url "…"`
For the user's own photographs: `--license "Own work, all rights held by the channel" --user-owns-rights`.
Never record a licence you have not read on the source page.
