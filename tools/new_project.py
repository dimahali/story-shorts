#!/usr/bin/env python
"""Start a video:  node story.mjs new <name> [--script path/to/script.txt] [--title "..."] [--language en|hi|ur] [--voice NAME]
                   node story.mjs new <name> --from <finished-project> --language hi|ur   (a translated version)
Creates projects/<name>/ with the fixed page, the engine link, and empty story files.
With --from it copies the pictures, credits, fact check and scene plan of the finished video, keeps its script
as research/source-narration.txt, and writes research/translation.md: the list of every spoken line and every
on-screen text to translate. Nothing is translated automatically: the agent writes the translation
(references/translation.md)."""
import argparse, json, pathlib, shutil
from _common import HOME, PROJECTS, slug, write_json

ap = argparse.ArgumentParser()
ap.add_argument("name"); ap.add_argument("--script"); ap.add_argument("--title", default="")
ap.add_argument("--language", default="en", choices=["en", "hi", "ur"]); ap.add_argument("--voice", default="")
ap.add_argument("--from", dest="src", default="")
VOICES = {"en": "en-US-AndrewMultilingualNeural", "hi": "hi-IN-SwaraNeural", "ur": "ur-PK-UzmaNeural"}
RATES = {"hi": "+10%"}           # the Hindi voice speaks slowly; +10% sounds natural and keeps Shorts under 50 s
NAMES = {"en": "English", "hi": "Hindi", "ur": "Urdu"}
a = ap.parse_args()
name = slug(a.name); p = PROJECTS / name
if p.exists():
    raise SystemExit(f"{p} already exists")
src = None
if a.src:
    src = PROJECTS / slug(a.src)
    if not (src / "story.json").exists():
        raise SystemExit(f"--from: {src} is not a project with a story.json")
    if a.language == json.loads((src / "story.json").read_text(encoding="utf-8")).get("language", "en"):
        raise SystemExit("--from makes a version in another language: give --language hi or --language ur (or en)")
for d in ("img", "research", "out"):
    (p / d).mkdir(parents=True)
shutil.copy(HOME / "engine/index.template.html", p / "index.html")
(p / "custom.js").write_text(encoding="utf-8", data="// Hand-drawn scenes for this video. Export one function per scene; see references/custom-scenes.md.\nexport {};\n")
(p / "narration.txt").write_text(pathlib.Path(a.script).read_text(encoding="utf-8-sig") if a.script else "", encoding="utf-8")
(p / "research/facts.md").write_text(encoding="utf-8", data="# Fact check\n\nOne row per claim. Verdict: correct / corrected / uncertain / removed / unchecked. Source: the full link you opened.\n\n| # | Claim in the script | Verdict | Source (https://…) |\n|---|---|---|---|\n")
write_json(p / "img/credits.json", {})
write_json(p / "story.json", {
    "id": name, "title": a.title or name.replace("-", " ").title(), "language": a.language,
    "voice": {"name": a.voice or VOICES[a.language], "rate": RATES.get(a.language, "+0%")},
    "bgm": "docu_drone", "palette": {"accent": "#FF3B30", "highlight": "#FFD400", "cool": "#BFE6FF"},
    "pronounce": {}, "scenes": []})
if src:
    s = json.loads((src / "story.json").read_text(encoding="utf-8"))
    shutil.rmtree(p / "img"); shutil.copytree(src / "img", p / "img", ignore=shutil.ignore_patterns("_sheet.jpg"))
    if (src / "custom.js").exists(): shutil.copy(src / "custom.js", p / "custom.js")
    if (src / "research/facts.md").exists():
        (p / "research/facts.md").write_text((src / "research/facts.md").read_text(encoding="utf-8") + f"\n\n## {NAMES[a.language]} version\nSame facts and sources as `{src.name}`. Every number in the translation must match a row above.\n", encoding="utf-8")
    (p / "research/source-narration.txt").write_text((src / "narration.txt").read_text(encoding="utf-8"), encoding="utf-8")
    texts = []
    def walk(o, where):
        if isinstance(o, dict):
            for k, v in o.items():
                if k in ("text", "label", "at", "until", "strikeAt", "notice", "title") and isinstance(v, str) and not v.startswith("+") and v.strip():
                    texts.append((where, k, v))
                elif k == "at" and isinstance(v, dict) and isinstance(v.get("at"), str) and not v["at"].startswith("+"):
                    texts.append((where, "at", v["at"]))
                else:
                    walk(v, where)
        elif isinstance(o, list):
            for x in o: walk(x, where)
    walk({k: v for k, v in s.items() if k in ("title", "notice", "thumbnailAt", "events")}, "story")
    for i, sc in enumerate(s.get("scenes", []), 1):
        walk(sc, f"scene {i}")
    lines = [f"# Translation: {src.name} ({NAMES.get(s.get('language', 'en'))}) → {NAMES[a.language]}",
             "", "Follow references/translation.md. Write the script fresh in natural spoken " + NAMES[a.language] + ", then",
             "translate every on-screen text below so it matches what the new narration says, and set every `at`",
             "phrase to words that are really spoken in the new narration.txt (in its order).", "",
             "## Spoken script (source)", "", "```", (src / "narration.txt").read_text(encoding="utf-8").strip(), "```", "",
             "## On-screen text and timing phrases in story.json", "", "| Where | Field | Source text | " + NAMES[a.language] + " |", "|---|---|---|---|"]
    lines += [f"| {w} | {k} | {v} | |" for w, k, v in texts]
    lines += ["", "## Words kept as they are (names, loanwords people really say)", "", "-", "",
              "## Back-translation (translate your version back to English, line by line, and compare)", "", "-", ""]
    (p / "research/translation.md").write_text("\n".join(lines), encoding="utf-8")
    s.update({"id": name, "language": a.language, "voice": {"name": a.voice or VOICES[a.language], "rate": RATES.get(a.language, "+0%")}, "pronounce": {}})
    if a.title: s["title"] = a.title
    write_json(p / "story.json", s)
    print(f"copied from {src.name}: {len(list((p / 'img').glob('*.jpg')))} pictures, credits, fact check, {len(s.get('scenes', []))} scenes")
    print(f"next: write narration.txt in {NAMES[a.language]}, then translate every line of research/translation.md into story.json")
print(p)
