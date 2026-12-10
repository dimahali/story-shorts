#!/usr/bin/env python
"""Find, choose and record pictures that are legal to use in a monetised video.

  search  <project> "query" ["query 2" ...] [--sources commons,openverse,nasa] [--n 16]
          -> research/images/<query>.json + .jpg contact sheet (numbered, with size and licence). With several
             queries, one combined sheet research/images/_all.jpg as well. LOOK at the sheet.
  pick    <project> <query> <number> <name> [--focus 0.5,0.4]
          -> downloads it to img/<name>.jpg and records author, licence and source in img/credits.json
  add     <project> <name> --file F | --url U  --license "CC BY 4.0" --author "..." --source-url "..."
          -> for a picture found by hand. The licence is required (unless --user-supplied).
  supplied <project> <file-or-folder> [...] [--key K] [--crop x0,y0,x1,y1] [--stand-in "LABEL"] [--author ".."]
          -> pictures the USER gave with the script. Used as given: no licence is asked for (the rights are the
             user's call). Marked as the real subject unless --stand-in. --crop takes fractions (0–1) of the
             picture, e.g. --crop 0,0,0.5,1 keeps the left half of a side-by-side collage.
  list    <project>   -> img/_sheet.jpg of everything chosen, plus the credit lines

Pictures the tool finds itself: only public-domain, CC0, CC BY and CC BY-SA are accepted. NonCommercial (NC) and NoDerivatives (ND)
licences are refused: the first forbids a monetised channel, the second forbids cropping and grading."""
import argparse, html, io, json, pathlib, re, sys, time, urllib.parse, urllib.request
from _common import project, read_json, write_json, slug, sheet, ssl_context

UA = {"User-Agent": "story-shorts/1.0 (image research tool)"}

_CTX = None

def fetch(url, binary=False, timeout=40, tries=4):
    import urllib.error
    global _CTX
    if _CTX is None: _CTX = ssl_context()
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout, context=_CTX) as r:
                data = r.read()
            return data if binary else json.loads(data)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or attempt == tries - 1: raise
            time.sleep(2 + attempt * 3)           # the image hosts rate-limit bursts

def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).strip()

def classify(lic):
    """-> (ok, attribution_required, note)"""
    l = (lic or "").lower().replace("_", " ")
    if not l.strip(): return False, True, "no licence stated"
    if re.search(r"\bnc\b|noncommercial|non-commercial", l): return False, True, "NonCommercial: not allowed on a monetised channel"
    if re.search(r"\bnd\b|noderiv", l): return False, True, "NoDerivatives: cropping or grading it is not allowed"
    if re.search(r"fair use|all rights|copyright(?!ed free)|non-free", l) and "public domain" not in l: return False, True, "not an open licence"
    if re.search(r"public domain|\bpd\b|pdm|cc0|cc-zero|no known copyright|no restrictions|nasa", l): return True, False, ""
    if re.search(r"\bby[- ]sa\b|cc[- ]by[- ]sa", l): return True, True, "ShareAlike: credit it, and adaptations of this picture carry the same licence. Prefer a CC BY or public-domain alternative if one is as good."
    if re.search(r"\bby\b|cc[- ]by|attribution", l): return True, True, ""
    if re.search(r"gfdl|fal|free art", l): return True, True, "copyleft licence: credit it and prefer an alternative"
    return False, True, "licence not recognised"

def commons(q, n):
    u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "generator": "search", "gsrsearch": q + " filetype:bitmap", "gsrnamespace": 6, "gsrlimit": n,
        "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime", "iiurlwidth": 500, "format": "json"})
    out = []
    pages = (fetch(u).get("query") or {}).get("pages") or {}
    for pg in sorted(pages.values(), key=lambda x: x.get("index", 0)):
        ii = (pg.get("imageinfo") or [{}])[0]; m = ii.get("extmetadata") or {}
        g = lambda k: clean((m.get(k) or {}).get("value", ""))
        out.append({"source": "Wikimedia Commons", "title": pg["title"].replace("File:", ""), "author": re.sub(r"(?i)^(no machine-readable author provided\.?|unknown author)\s*", "", g("Artist") or g("Credit")).split(" assumed")[0].strip(),
                    "license": g("LicenseShortName") or g("UsageTerms"), "license_url": g("LicenseUrl"),
                    "source_url": ii.get("descriptionurl", ""), "url": ii.get("url"), "commons_title": pg["title"],
                    "thumb": ii.get("thumburl") or ii.get("url"),
                    "width": ii.get("width", 0), "height": ii.get("height", 0), "description": g("ImageDescription")[:300], "date": g("DateTimeOriginal")[:40]})
    return out

def openverse(q, n):
    u = "https://api.openverse.org/v1/images/?" + urllib.parse.urlencode({"q": q, "license_type": "commercial,modification", "page_size": min(n, 20)})
    out = []
    for r in fetch(u).get("results", []):
        lic = r.get("license", "").upper(); lic = {"PDM": "Public domain", "CC0": "CC0"}.get(lic, f"CC {lic} {r.get('license_version') or ''}".strip())
        out.append({"source": f"Openverse ({r.get('source', '')})", "title": r.get("title") or "", "author": r.get("creator") or "",
                    "license": lic, "license_url": r.get("license_url", ""), "source_url": r.get("foreign_landing_url", ""),
                    "url": r.get("url"), "thumb": r.get("thumbnail") or r.get("url"), "width": r.get("width") or 0, "height": r.get("height") or 0, "description": "", "date": ""})
    return out

def nasa(q, n):
    u = "https://images-api.nasa.gov/search?" + urllib.parse.urlencode({"q": q, "media_type": "image"})
    out = []
    for it in fetch(u).get("collection", {}).get("items", [])[:n]:
        d = (it.get("data") or [{}])[0]; th = (it.get("links") or [{}])[0].get("href", "")
        out.append({"source": "NASA", "title": d.get("title", ""), "author": d.get("photographer") or d.get("secondary_creator") or "NASA" + ("/" + d["center"] if d.get("center") else ""),
                    "license": "Public domain (NASA)", "license_url": "https://www.nasa.gov/nasa-brand-center/images-and-media/", "source_url": f"https://images.nasa.gov/details/{d.get('nasa_id', '')}",
                    "url": re.sub(r"~thumb\.", "~large.", th), "thumb": th, "width": 0, "height": 0, "description": (d.get("description") or "")[:300], "date": (d.get("date_created") or "")[:10]})
    return out

SOURCES = {"commons": commons, "openverse": openverse, "nasa": nasa}

def credit_line(c):
    who = (c.get("author") or "Unknown author")[:60]
    lic = c["license"]
    return f"{who} · {lic}" if c.get("attribution_required") else f"{who} · public domain"

def load_image(data):
    from PIL import Image
    im = Image.open(io.BytesIO(data)); im.load()
    return im.convert("RGB")

def search_one(a, query):
    p = project(a.project); d = p / "research/images"; d.mkdir(parents=True, exist_ok=True)
    res = []
    for name in a.sources.split(","):
        try:
            res += SOURCES[name.strip()](query, a.n)
        except Exception as e:
            print(f"  {name}: search failed ({e})")
    keep = []
    for r in res:
        ok, attr, note = classify(r["license"])
        r.update(ok=ok, attribution_required=attr, note=note)
        if ok and r.get("url") and not re.search(r"\.(svg|tiff?|gif|pdf|djvu)(\?|$)", r["url"], re.I):
            keep.append(r)
    refused = len(res) - len(keep)
    keep = [r for r in keep if not r["width"] or min(r["width"], r["height"]) >= 600][: a.n * 2]
    def thumb(r):
        try:
            return load_image(fetch(r["thumb"], binary=True, timeout=20, tries=2))
        except Exception:
            return None
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(4) as ex:
        thumbs = list(ex.map(thumb, keep))
    items = []
    for i, (r, im) in enumerate(zip(keep, thumbs), 1):
        r["n"] = i
        if im is not None and not r["width"]: r["width"], r["height"] = im.size
        items.append((im, f"#{i}  {r['width']}×{r['height']}  {r['source'][:14]}", f"{r['license'][:18]} · {r['author'][:16]}"))
    key = slug(query)
    write_json(d / f"{key}.json", {"query": query, "results": keep})
    if items: sheet(items, d / f"{key}.jpg")
    print(f'"{query}": {len(keep)} usable, {refused} refused for their licence or format')
    for r in keep:
        flag = "  (!) " + r["note"].split(":")[0] if r["note"] else ""
        if r.get("commons_title") and r["width"] < 960: flag += "  (!) too small to fetch automatically"
        print(f"  #{r['n']:<2} {r['width']}×{r['height']:<5} {r['license'][:16]:<16} {r['title'][:58]}{flag}")
    return (d / f"{key}.jpg") if items else None



def cmd_search(a):
    """One or more queries. Several queries also give one combined sheet, so a single look covers every shot."""
    from PIL import Image, ImageDraw
    p = project(a.project); sheets = []
    for q in a.queries:
        f = search_one(a, q)
        if f: sheets.append((q, f))
    if not sheets: sys.exit("No usable pictures found. Try other words, or --sources commons,openverse,nasa")
    look = sheets[0][1]
    if len(sheets) > 1:
        ims = [(q, Image.open(f)) for q, f in sheets]
        ncol = 2 if len(ims) < 5 else 3; cols = [[] for _ in range(ncol)]; hs = [0] * ncol
        for q, im in sorted(ims, key=lambda x: -x[1].height):
            k = hs.index(min(hs)); cols[k].append((q, im)); hs[k] += im.height + 56
        out = Image.new("RGB", (1440 * ncol, max(hs)), (0, 0, 0)); dr = ImageDraw.Draw(out)
        from _common import sheet_font
        for k, col in enumerate(cols):
            y = 0
            for q, im in col:
                dr.text((k * 1440 + 12, y + 6), f'"{q}"', fill=(255, 220, 0), font=sheet_font(40)); out.paste(im, (k * 1440, y + 56)); y += im.height + 56
        out.thumbnail((2600, 2600)); look = p / "research/images/_all.jpg"; out.save(look, quality=85)
    print(f"Look at the pictures before choosing: {look}")
    print(f'Then: node story.mjs images pick {p.name} "<query>" <number> <key> --real | --stand-in')

SHOWS_HELP = """Say what this picture is before it can be used:
  --real                 it shows the actual person, place, object or event the script talks about
  --stand-in             it only illustrates the idea (stock photo, a similar place, another car, another baby)
  --stand-in "REPLICA"   the same, with your own short label (REPLICA, MODEL, ILLUSTRATION, SAME PLACE TODAY)
A stand-in is labelled on screen automatically. When unsure, it is a stand-in."""

def shows_of(a, meta=None):
    if a.real and a.stand_in is not None: sys.exit("Use --real or --stand-in, not both.")
    if not a.real and a.stand_in is None:
        about = ""
        if meta: about = f'\nThe source describes it as: "{meta.get("title", "")}"' + (f' — {clean(meta.get("description", ""))[:200]}' if meta.get("description") else "") + "\n"
        sys.exit(about + SHOWS_HELP)
    return ("real", "") if a.real else ("stand-in", (a.stand_in or "ILLUSTRATIVE PHOTO").upper()[:28])

def save(p, name, data, meta):
    im = load_image(data)
    if meta.get("crop"):
        x0, y0, x1, y1 = meta["crop"]; W, H = im.size
        im = im.crop((round(x0 * W), round(y0 * H), round(x1 * W), round(y1 * H)))
    if max(im.size) > 2400: im.thumbnail((2400, 2400))
    f = f"{slug(name)}.jpg"; im.save(p / "img" / f, quality=91)
    ok, attr, note = classify(meta["license"])
    if meta.get("user_supplied"): attr, note = bool(meta.get("author")), ""     # credited on screen only if the user named a credit
    c = {"file": f, "title": meta.get("title", ""), "author": meta.get("author", ""), "license": meta["license"], "license_url": meta.get("license_url", ""),
         "source": meta.get("source", ""), "source_url": meta.get("source_url", ""), "width": im.size[0], "height": im.size[1], "attribution_required": attr, "note": note}
    c["credit_line"] = credit_line(c)
    if meta.get("focus"): c["focus"] = meta["focus"]
    c["shows"], c["label"] = meta["shows"]
    if meta.get("user_supplied"): c["user_supplied"] = True
    if meta.get("description"): c["description"] = clean(meta["description"])[:240]
    cr = read_json(p / "img/credits.json", {}); cr[slug(name)] = c; write_json(p / "img/credits.json", cr)
    print(f"img/{f}  {im.size[0]}×{im.size[1]}  " + ("supplied by the user" if c.get("user_supplied") else c['credit_line']) + (f"\n  note: {note}" if note else ""))
    if min(im.size) < 900: print("  WARNING: small picture. Use it in a 'card' layout, not full-screen, or find a larger one.")
    if c["shows"] == "stand-in": print(f'  marked as a stand-in: every scene using it shows the label "{c["label"]}"')
    elif c.get("user_supplied"): print("  marked REAL (supplied with the script). Pass --stand-in if the user says it only illustrates the story.")
    else: print(f'  marked REAL. The source calls it: "{c["title"]}". If that is not the exact subject of the script, pick it again with --stand-in.')

def cmd_pick(a):
    p = project(a.project); doc = read_json(p / "research/images" / f"{slug(a.query)}.json")
    if not doc: sys.exit("Run search for that query first")
    r = next((x for x in doc["results"] if x["n"] == a.number), None)
    if not r: sys.exit("No result with that number")
    r["shows"] = shows_of(a, r)
    url = r["url"]
    if r.get("commons_title"):
        # Wikimedia serves anonymous tools only its standard thumbnail widths, not original files.
        w = next((x for x in (3840, 1920, 1280, 960, 500) if x <= r["width"]), None)
        if not w or w < 960:
            sys.exit(f"Wikimedia only serves this {r['width']}px picture to tools at 500px, which is too soft for video.\n"
                     f"Pick a larger result, or download it by hand from {r['source_url']} and run:\n"
                     f"  node story.mjs images add {p.name} {a.name} --file <downloaded file> --license \"{r['license']}\" --author \"{r['author']}\" --source-url \"{r['source_url']}\"")
        u = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({"action": "query", "titles": r["commons_title"], "prop": "imageinfo", "iiprop": "url", "iiurlwidth": w, "format": "json"})
        pages = fetch(u)["query"]["pages"]; url = next(iter(pages.values()))["imageinfo"][0].get("thumburl") or url
    save(p, a.name, fetch(url, binary=True, timeout=120), r)

def cmd_add(a):
    p = project(a.project)
    if a.user_supplied:
        if not (a.real or a.stand_in is not None): a.real = True
        data = pathlib.Path(a.file).read_bytes() if a.file else fetch(a.url, binary=True, timeout=90)
        return save(p, a.name, data, {"shows": shows_of(a), "license": a.license or "Supplied by the user", "author": a.author, "source_url": a.source_url or a.url or "",
                                      "source": "supplied by the user", "title": a.title or a.name, "user_supplied": True, "crop": parse_crop(a.crop)})
    if not a.license: sys.exit("--license is required (or --user-supplied for a picture the user gave with the script)")
    ok, attr, note = classify(a.license)
    if not ok and not a.user_owns_rights:
        sys.exit(f'Refused: "{a.license}" ({note}). If the user made this picture or holds written permission, pass --user-owns-rights and say so in --license.')
    data = pathlib.Path(a.file).read_bytes() if a.file else fetch(a.url, binary=True, timeout=90)
    save(p, a.name, data, {"shows": shows_of(a), "license": a.license, "author": a.author, "source_url": a.source_url or a.url or "", "source": a.source or "added by hand", "title": a.title or a.name})

IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif", ".tif", ".tiff", ".heic", ".avif"}

def parse_crop(v):
    if not v: return None
    try:
        x0, y0, x1, y1 = (float(x) for x in v.split(","))
    except ValueError:
        sys.exit("--crop takes four fractions: x0,y0,x1,y1 (e.g. 0,0,0.5,1 for the left half)")
    if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1): sys.exit("--crop values must be fractions from 0 to 1, with x0 < x1 and y0 < y1")
    return (x0, y0, x1, y1)

def cmd_supplied(a):
    """Pictures the user handed over with the script: use them as given."""
    p = project(a.project); files = []
    for x in a.paths:
        q = pathlib.Path(x).expanduser()
        if q.is_dir(): files += sorted(f for f in q.iterdir() if f.suffix.lower() in IMG_EXT)
        elif q.is_file(): files.append(q)
        else: sys.exit(f"Not found: {x}")
    if not files: sys.exit("No picture files found in what was given")
    if a.key and len(files) > 1: sys.exit("--key names one picture; give one file, or leave --key out to name them after their files")
    cr = read_json(p / "img/credits.json", {})
    if not (a.real or a.stand_in is not None): a.real = True
    for f in files:
        key = slug(a.key or f.stem) or "supplied"
        if not a.key:
            base, i = key, 2
            while key in cr: key, i = f"{base}-{i}", i + 1
        try:
            save(p, key, f.read_bytes(), {"shows": shows_of(a), "license": "Supplied by the user", "author": a.author, "source_url": a.source_url,
                                          "source": "supplied by the user", "title": a.title or f.name, "user_supplied": True, "crop": parse_crop(a.crop)})
        except Exception as e:
            sys.exit(f"{f.name}: could not be read as a picture ({e}). Convert it to JPG or PNG and run again.")
        cr = read_json(p / "img/credits.json", {})
    print(f"Use the keys above in story.json. Look at them with: node story.mjs images list {p.name}")

def cmd_mark(a):
    """Change what an already chosen picture is recorded as."""
    p = project(a.project); cr = read_json(p / "img/credits.json", {})
    if a.name not in cr: sys.exit(f'No picture "{a.name}" in img/credits.json. Chosen pictures: {", ".join(cr) or "none"}')
    cr[a.name]["shows"], cr[a.name]["label"] = shows_of(a, cr[a.name]); write_json(p / "img/credits.json", cr)
    print(f'{a.name}: {cr[a.name]["shows"]}' + (f' — on-screen label "{cr[a.name]["label"]}"' if cr[a.name]["label"] else ""))

def cmd_list(a):
    p = project(a.project); cr = read_json(p / "img/credits.json", {})
    if not cr: sys.exit("No pictures chosen yet")
    sheet([(p / "img" / c["file"], f"{k}  {c['width']}×{c['height']}", c["credit_line"]) for k, c in cr.items()], p / "img/_sheet.jpg")
    for k, c in cr.items(): print(f"{k:<18} {c['width']}×{c['height']:<5} {(c.get('shows') or 'NOT MARKED real / stand-in'):<9} {c['credit_line']}  {c['source_url']}\n{'':<18} source title: {c.get('title', '')[:90]}")
    print(p / "img/_sheet.jpg")

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
sub = ap.add_subparsers(dest="cmd", required=True)
s = sub.add_parser("search"); s.add_argument("project"); s.add_argument("queries", nargs="+"); s.add_argument("--sources", default="commons,openverse"); s.add_argument("--n", type=int, default=16); s.set_defaults(f=cmd_search)
s = sub.add_parser("pick"); s.add_argument("project"); s.add_argument("query"); s.add_argument("number", type=int); s.add_argument("name"); s.add_argument("--real", action="store_true"); s.add_argument("--stand-in", nargs="?", const="", default=None); s.set_defaults(f=cmd_pick)
s = sub.add_parser("add"); s.add_argument("project"); s.add_argument("name"); s.add_argument("--file"); s.add_argument("--url"); s.add_argument("--license", default=""); s.add_argument("--author", default=""); s.add_argument("--source-url", default=""); s.add_argument("--source", default=""); s.add_argument("--title", default=""); s.add_argument("--user-owns-rights", action="store_true"); s.add_argument("--user-supplied", action="store_true"); s.add_argument("--crop", default=""); s.add_argument("--real", action="store_true"); s.add_argument("--stand-in", nargs="?", const="", default=None); s.set_defaults(f=cmd_add)
s = sub.add_parser("supplied"); s.add_argument("project"); s.add_argument("paths", nargs="+"); s.add_argument("--key", default=""); s.add_argument("--crop", default=""); s.add_argument("--author", default=""); s.add_argument("--source-url", default=""); s.add_argument("--title", default=""); s.add_argument("--real", action="store_true"); s.add_argument("--stand-in", nargs="?", const="", default=None); s.set_defaults(f=cmd_supplied)
s = sub.add_parser("mark"); s.add_argument("project"); s.add_argument("name"); s.add_argument("--real", action="store_true"); s.add_argument("--stand-in", nargs="?", const="", default=None); s.set_defaults(f=cmd_mark)
s = sub.add_parser("list"); s.add_argument("project"); s.set_defaults(f=cmd_list)
a = ap.parse_args(); a.f(a)
