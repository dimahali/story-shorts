# Vendored: explainer-video (subset)

The files in this folder come from https://github.com/kaomei/explainer-video (MIT, (c) 2026 Crazy Mei), commit
dde4483be8b1276cc06ebeeaae5a454604dfe6f8. Only the parts story-shorts uses are included: the headless renderer,
the layout check, the canvas stage and the sound-effect / music synthesiser.

Local changes:
- `core/render/readcheck.mjs`, `core/render/render-video.mjs`: the Python interpreter is taken from the
  `STORY_PYTHON` environment variable when set (Windows has no `python3` command).
- `core/render/render-video.mjs`: x264 quality comes from `STORY_CRF` (default 21 instead of 18) for smaller files.
- `core/render/readcheck.mjs`: the text-collision check is stricter (10% overlap, and stamps are included).
