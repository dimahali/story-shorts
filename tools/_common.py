"""Shared helpers for the story-shorts tools."""
import json, os, pathlib, re, ssl, sys

HOME = pathlib.Path(__file__).resolve().parent.parent          # the repository folder
VENDOR = HOME / "vendor" / "explainer-video"
PROJECTS = HOME / "projects"

def extra_ca_files():
    """Certificate files an agent's terminal or a company proxy asks us to trust (Antigravity sets SSL_CERT_FILE)."""
    seen = []
    for var in ("SSL_CERT_FILE", "REQUESTS_CA_BUNDLE", "CURL_CA_BUNDLE", "NODE_EXTRA_CA_CERTS"):
        f = os.environ.get(var)
        if f and os.path.isfile(f) and f not in seen: seen.append(f)
    return seen

def trust(ctx):
    """Add every certificate source we know to a context. Verification stays on; the trust list only grows."""
    for f in extra_ca_files():
        try: ctx.load_verify_locations(cafile=f)
        except Exception: pass
    return ctx

def ssl_context():
    """Public websites AND a proxy certificate must both verify, so trust the union:
    the system store, certifi's list, and any file named in the environment."""
    saved = {k: os.environ.pop(k) for k in ("SSL_CERT_FILE", "SSL_CERT_DIR") if k in os.environ}
    try: ctx = ssl.create_default_context()          # system store, not replaced by SSL_CERT_FILE
    finally: os.environ.update(saved)
    try:
        import certifi
        ctx.load_verify_locations(cafile=certifi.where())
    except Exception: pass
    return trust(ctx)

def script_hash(text):
    """Identity of a narration script, independent of line endings and outer whitespace."""
    import hashlib
    return hashlib.sha1(text.lstrip("\ufeff").replace("\r\n", "\n").strip().encode("utf-8")).hexdigest()[:16]

def read_text(p):
    return pathlib.Path(p).read_text(encoding="utf-8-sig")      # utf-8-sig: Windows editors may add a byte-order mark

def project(arg):
    """Accept a project name or a path."""
    p = pathlib.Path(arg)
    if not p.exists():
        p = PROJECTS / arg
    if not p.exists():
        sys.exit(f"No such project: {arg} (looked in {PROJECTS})")
    return p.resolve()

def read_json(p, default=None):
    p = pathlib.Path(p)
    if not p.exists(): return default
    try:
        return json.loads(p.read_text(encoding="utf-8-sig"))
    except json.JSONDecodeError as e:
        sys.exit(f"{p.name} is not valid JSON (line {e.lineno}, column {e.colno}): {e.msg}")

def write_json(p, data):
    pathlib.Path(p).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:60] or "x"

def sheet_font(size):
    from PIL import ImageFont
    for cand in (HOME / "engine/fonts/barlow-condensed-latin-600-normal.woff", "/System/Library/Fonts/Helvetica.ttc", "C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(str(cand), size)
        except Exception:
            continue
    try: return ImageFont.load_default(size=size)
    except TypeError: return ImageFont.load_default()

def sheet(items, out, cols=4, cell=360, label_h=64):
    """Contact sheet. items = [(image_path_or_PIL, 'line 1', 'line 2'), ...]"""
    from PIL import Image, ImageDraw, ImageFont
    font = sheet_font(21)
    thumbs = []
    for src, a, b in items:
        try:
            im = src if hasattr(src, "size") else Image.open(src)
            im = im.convert("RGB"); im.thumbnail((cell, cell * 2))
        except Exception:
            im = Image.new("RGB", (cell, cell), (60, 0, 0))
        thumbs.append((im, a, b))
    rows = [thumbs[i:i + cols] for i in range(0, len(thumbs), cols)]
    heights = [max(t[0].height for t in r) + label_h for r in rows]
    canvas = Image.new("RGB", (cols * cell, sum(heights) or cell), (14, 16, 20))
    d = ImageDraw.Draw(canvas); y = 0
    for r, h in zip(rows, heights):
        for c, (im, a, b) in enumerate(r):
            x = c * cell
            canvas.paste(im, (x + (cell - im.width) // 2, y))
            d.text((x + 6, y + h - label_h + 6), str(a)[:34], fill=(255, 255, 255), font=font)
            d.text((x + 6, y + h - label_h + 32), str(b)[:34], fill=(170, 220, 120), font=font)
        y += h
    canvas.save(out, quality=86)
    return out
