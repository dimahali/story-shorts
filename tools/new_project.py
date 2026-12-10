#!/usr/bin/env python
"""Start a video:  node story.mjs new <name> [--script path/to/script.txt] [--title "..."] [--language en|hi|ur] [--voice NAME]
Creates projects/<name>/ with the fixed page, the engine link, and empty story files."""
import argparse, pathlib, shutil
from _common import HOME, PROJECTS, slug, write_json

ap = argparse.ArgumentParser()
ap.add_argument("name"); ap.add_argument("--script"); ap.add_argument("--title", default="")
ap.add_argument("--language", default="en", choices=["en", "hi", "ur"]); ap.add_argument("--voice", default="")
VOICES = {"en": "en-US-AndrewMultilingualNeural", "hi": "hi-IN-SwaraNeural", "ur": "ur-PK-UzmaNeural"}
a = ap.parse_args()
name = slug(a.name); p = PROJECTS / name
if p.exists():
    raise SystemExit(f"{p} already exists")
for d in ("img", "research", "out"):
    (p / d).mkdir(parents=True)
shutil.copy(HOME / "engine/index.template.html", p / "index.html")
(p / "custom.js").write_text(encoding="utf-8", data="// Hand-drawn scenes for this video. Export one function per scene; see references/custom-scenes.md.\nexport {};\n")
(p / "narration.txt").write_text(pathlib.Path(a.script).read_text(encoding="utf-8-sig") if a.script else "", encoding="utf-8")
(p / "research/facts.md").write_text(encoding="utf-8", data="# Fact check\n\nOne row per claim. Verdict: correct / corrected / uncertain / removed / unchecked. Source: the full link you opened.\n\n| # | Claim in the script | Verdict | Source (https://…) |\n|---|---|---|---|\n")
write_json(p / "img/credits.json", {})
write_json(p / "story.json", {
    "id": name, "title": a.title or name.replace("-", " ").title(), "language": a.language,
    "voice": {"name": a.voice or VOICES[a.language], "rate": "+0%"},
    "bgm": "docu_drone", "palette": {"accent": "#FF3B30", "highlight": "#FFD400", "cool": "#BFE6FF"},
    "pronounce": {}, "scenes": []})
print(p)
