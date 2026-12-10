---
name: story-short
description: Make a finished documentary-style YouTube Short (9:16, narrated, real licensed photographs, word-synced captions, music and sound effects) from a script, a raw story (Quora, Reddit, a post) or just a topic, in English, Hindi or Urdu, with a male or female voice, including natural Hindi/Urdu versions of an English video. Use when the user gives a script, story, topic or pictures and wants a history / science / mystery / true-story / inspirational Short, or asks to turn a script into a video end to end.
---

# Story Short

The full workflow lives in `AGENTS.md` at the root of the story-shorts repository (the folder that contains
`story.mjs`). Read that file now and follow it exactly, step by step. Run every command from that folder.

The parts that make or break a video, all detailed there:
- Fact-check first; every claim and every number gets a sourced row in `research/facts.md`.
- Write three hooks and keep the strongest: finished by ~3 s, concrete, opens a question
  (`references/scripting.md`).
- Hindi / Urdu, written directly or as a version of an English video (`new <name>-ur --from <name>
  --language ur`): never word for word. Follow `references/translation.md`: meaning and feeling first,
  everyday spoken words, names and loanwords kept, respect forms, back-translation.
- Pictures the user supplies are used as given; pictures you find need a free licence.
- Run `check` until no `HOOK`, `RETENTION`, `SCRIPT`, `ACCURACY`, `LANGUAGE` or `SCREEN` warning is left, then `build`, then look at
  `out/review.jpg`.
- Report honestly; never upload or publish anything yourself.
