// story-kit.js — data-driven documentary Shorts.
// One video = story.json (scenes + overlays pinned to phrases of the narration)
//           + cues.json  (word timings, written by tools/narrate.py)
//           + img/credits.json (image files and their licences, written by tools/find_images.py)
// Every frame is a pure function of t, so the renderer can seek anywhere.
import { ExplainerStage } from "/core/runtime/stage.js";
import { clamp, lerp, createRng, Easing } from "/core/runtime/motion.js";

// The typefaces ship with the engine (SIL Open Font License) so every computer renders the same video:
// Barlow Condensed for Latin, Noto Sans Devanagari for Hindi, Noto Nastaliq Urdu for Urdu. They share one family
// name split by unicode-range, so mixed text ("22 साल", "1982 میں") picks the right glyphs by itself.
const FONT = '"Story Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
async function loadFonts() {
  const base = new URL("./fonts/", import.meta.url);
  const jobs = [];
  for (const w of [600, 700, 800]) for (const [sub, range] of [["latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"], ["latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF"]]) {
    const f = new FontFace("Story Condensed", `url(${new URL(`barlow-condensed-${sub}-${w}-normal.woff2`, base)}) format("woff2")`, { weight: String(w), unicodeRange: range });
    jobs.push(f.load().then((x) => document.fonts.add(x)));
  }
  const DEVA = "U+0900-097F, U+1CD0-1CF9, U+200C-200D, U+20A8, U+20B9, U+25CC, U+A830-A839, U+A8E0-A8FF";
  const ARAB = "U+0600-06FF, U+0750-077F, U+0870-088E, U+0890-0891, U+0898-08E1, U+08E3-08FF, U+200C-200E, U+2010-2011, U+204F, U+2E41, U+FB50-FDFF, U+FE70-FE74, U+FE76-FEFC";
  for (const w of [600, 700, 800]) {
    jobs.push(new FontFace("Story Condensed", `url(${new URL(`noto-sans-devanagari-devanagari-${w}-normal.woff2`, base)}) format("woff2")`, { weight: String(w), unicodeRange: DEVA }).load().then((x) => document.fonts.add(x)));
    jobs.push(new FontFace("Story Condensed", `url(${new URL(`noto-nastaliq-urdu-arabic-${Math.min(w, 700)}-normal.woff2`, base)}) format("woff2")`, { weight: String(w), unicodeRange: ARAB }).load().then((x) => document.fonts.add(x)));
  }
  await Promise.all(jobs);
}
const E = Easing.easeOutCubic;
const IO = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const backOut = (x) => { x = clamp(x); const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const ramp = (t, a, d = 0.3) => clamp((t - a) / d);
const win = (t, a, b, fi = 0.25, fo = 0.25) => Math.min(ramp(t, a, fi), clamp((b - t) / fo));

const GRADES = {
  natural: { filter: "contrast(1.05) saturate(0.95)" },
  cold: { filter: "saturate(0.8) contrast(1.1) brightness(0.85)", tint: ["#1a2a3a", 0.35, "soft-light"] },
  warm: { filter: "saturate(1.08) contrast(1.05) sepia(0.18)" },
  noir: { filter: "grayscale(1) contrast(1.2) brightness(0.8)" },
  faded: { filter: "saturate(0.6) contrast(0.95) sepia(0.2)" },
  dark: { filter: "brightness(0.68) saturate(0.85) contrast(1.1)" },
  blue: { filter: "grayscale(0.7) brightness(0.75) contrast(1.15)", tint: ["#2b6ea8", 0.45, "color"] },
  xray: { filter: "grayscale(1) invert(1) contrast(1.7) brightness(0.75)", tint: ["#2f8cff", 0.55, "color"] },
  red: { filter: "grayscale(0.6) contrast(1.15) brightness(0.8)", tint: ["#7a0000", 0.4, "multiply"] },
};
const MOVES = [
  { from: { zoom: 1.03 }, to: { zoom: 1.16 } },
  { from: { zoom: 1.18 }, to: { zoom: 1.04 } },
  { from: { zoom: 1.12, dx: -0.07 }, to: { zoom: 1.12, dx: 0.07 } },
  { from: { zoom: 1.12, dx: 0.07 }, to: { zoom: 1.12, dx: -0.07 } },
];
// Only moments that deserve a sound get one automatically; headlines and chips stay silent unless given "sfx".
const AUTO_SFX = { stamp: ["impact", 0.85], counter: ["riser", 0.5], pin: ["radar_ping", 0.5], checklist: ["pop", 0.5] };

// letters and digits of any script (Latin, Devanagari, Arabic/Urdu …); accents and vowel signs dropped on both sides
const norm = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]/gu, "");
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
// Urdu lines are drawn with the canvas in right-to-left mode, so "22 سال" keeps the number on the reader's side.
// (Invisible bidi control characters are not used: they are not in the Urdu font and break the letter joining.)
// Nastaliq also reads larger than Latin at the same pixel size, so Urdu text is drawn a little smaller.
const URDU_SCALE = 0.84;
const dirOf = (t) => (RTL.test(t) ? "rtl" : "ltr");
// Honesty labels in the video's own language. Labels not in this list are shown as written: give a scene its
// own "label" in Hindi or Urdu (check warns about English labels in a Hindi or Urdu video).
const LABELS = {
  hi: { "ILLUSTRATIVE PHOTO": "सांकेतिक तस्वीर", "SAME MODEL": "वही मॉडल", "SIMILAR INSECT": "मिलता-जुलता कीड़ा", "SIMILAR SPECIES": "मिलती-जुलती प्रजाति",
        "REPLICA": "प्रतिकृति", "MODEL": "मॉडल", "SAME PLACE TODAY": "यही जगह, आज", "ILLUSTRATION": "चित्रण", "UNVERIFIED STORY": "अपुष्ट कहानी" },
  ur: { "ILLUSTRATIVE PHOTO": "علامتی تصویر", "SAME MODEL": "وہی ماڈل", "SIMILAR INSECT": "ملتا جلتا کیڑا", "SIMILAR SPECIES": "ملتی جلتی نسل",
        "REPLICA": "نقل", "MODEL": "ماڈل", "SAME PLACE TODAY": "یہی جگہ، آج", "ILLUSTRATION": "خاکہ", "UNVERIFIED STORY": "غیر تصدیق شدہ کہانی" },
};
let LANG = "en";
const localLabel = (t) => (LABELS[LANG] && LABELS[LANG][String(t).trim().toUpperCase()]) || t;
// Nastaliq's own space is narrower than the natural gap after letters that do not join (ر ا د و), so words would
// seem to break in the wrong places ("دشر تھما نجھی"). Urdu lines get a double-width word space (triple looked gappy).
const spaced = (t) => (RTL.test(t) ? String(t).replace(/ +/g, "\u0020\u0020") : t);

export async function runStory(custom = {}) {
  const get = async (u, optional) => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) { if (optional) return null; throw new Error("missing " + u); } return r.json(); };
  const [story, cues, creditsDoc] = await Promise.all([get("./story.json"), get("./cues.json"), get("./img/credits.json", true)]);
  const credits = creditsDoc || {};
  const report = { errors: [], warnings: [], scenes: [] };
  window.STORY_REPORT = report;
  try { await loadFonts(); } catch (e) { report.errors.push("the bundled typeface did not load (engine/fonts is incomplete): " + e.message); }

  // ------------------------------------------------------------ phrase anchors
  const words = cues.words;
  let stream = ""; const cmap = []; const wstart = [];
  words.forEach((w, i) => { wstart.push(stream.length); const n = norm(w.w); for (let k = 0; k < n.length; k++) cmap.push(i); stream += n; });
  const charAt = (time) => { let i = words.findIndex((w) => w.e > time); if (i < 0) i = words.length - 1; return wstart[i]; };
  // at: seconds | "+1.5" (after the scene starts) | "a phrase from the narration" | "phrase|2" (2nd time it is said)
  //     | { at: <any of those>, offset: seconds }
  function resolve(at, sceneT, where) {
    let off = 0;
    if (at && typeof at === "object") { off = at.offset || 0; at = at.at; }
    if (at == null) return sceneT + off;
    if (typeof at === "number") return at + off;
    if (/^\+\d/.test(at)) return sceneT + parseFloat(at) + off;
    let [phrase, occ] = at.split("|"); occ = parseInt(occ || "1", 10);
    const key = norm(phrase);
    let pos = charAt(sceneT) - 1;
    for (let k = 0; k < occ && pos !== -2; k++) { pos = stream.indexOf(key, pos + 1); if (pos < 0) pos = -2; }
    if (pos === -2 || !key) { report.errors.push(`${where}: the phrase "${phrase}" is not in the narration after ${sceneT.toFixed(1)}s`); return sceneT + off; }
    return Math.max(0, words[cmap[pos]].s - 0.06 + off);
  }

  const DUR = Math.ceil((cues.duration + (story.tail ?? 1.4)) * 10) / 10;
  const P = { accent: "#FF3B30", highlight: "#FFD400", cool: "#BFE6FF", white: "#FFFFFF", bone: "#F2E8D5", green: "#5CE08A", bg: "#05070A", ...(story.palette || {}) };
  const col = (c, d = "#fff") => (c ? (P[c] || c) : d);

  LANG = story.language || "en";
  const scenes = (story.scenes || []).map((s) => ({ ...s }));
  if (!scenes.length) report.errors.push("story.json has no scenes");
  let prev = 0;
  scenes.forEach((s, i) => {
    s.i = i;
    s.t0 = i === 0 && s.at == null ? 0 : resolve(s.at, prev, `scene ${i + 1}`);
    if (i === 0 && s.t0 < 0.5) s.t0 = 0;
    if (s.t0 < prev - 0.01) report.errors.push(`scene ${i + 1} starts before scene ${i} (${s.t0.toFixed(2)}s < ${prev.toFixed(2)}s)`);
    prev = s.t0;
  });
  scenes.forEach((s, i) => { s.t1 = i + 1 < scenes.length ? scenes[i + 1].t0 : DUR + 1; });
  if (!scenes.length) return;
  const events = [];
  const addEvent = (t, sfx, gain, forced) => { if (!sfx || sfx === "none") return; events.push({ t: Math.max(0, +t.toFixed(2)), sfx, gain, forced }); };

  scenes.forEach((s, i) => {
    const where = `scene ${i + 1}`;
    const len = Math.min(s.t1, DUR) - s.t0;
    if (len < 1.2) report.warnings.push(`${where} is only ${len.toFixed(1)}s long`);
    if (len > 9 && !(s.overlays || []).length) report.warnings.push(`${where} holds one picture for ${len.toFixed(1)}s with nothing changing`);
    if (s.image && !credits[s.image]) report.errors.push(`${where}: image "${s.image}" is not in img/credits.json (add it with: node story.mjs images pick …)`);
    if (s.custom && typeof custom[s.custom] !== "function") report.errors.push(`${where}: custom scene "${s.custom}" is not exported by custom.js`);
    if (!s.image && !s.custom && (s.layout || "photo") !== "plate") report.errors.push(`${where}: needs an image, a custom drawing, or layout "plate"`);
    s.grade = typeof s.grade === "string" ? (GRADES[s.grade] || { filter: s.grade }) : (s.grade || GRADES[story.grade] || GRADES.natural);
    if (s.tint) s.grade = { ...s.grade, tint: s.tint };
    s.move = s.move || MOVES[i % MOVES.length];
    if (i > 0 && s.sfx !== false) addEvent(s.t0, typeof s.sfx === "string" ? s.sfx : (s.cut === "flash" ? "shutter" : "whoosh"), 0.4, typeof s.sfx === "string");
    const ov = [];
    for (const raw of s.overlays || []) {
      if (raw.type === "checklist") {
        (raw.items || []).forEach((it, k) => ov.push({ type: "chip", text: "✓  " + it.text, at: it.at, row: (raw.row ?? 1) + k, until: raw.until, pos: raw.pos, dy: raw.dy, size: raw.size ?? 56, _check: true, sfx: raw.sfx, _kind: "checklist" }));
      } else ov.push({ ...raw });
    }
    // a text-only plate has no picture to leave room for: its rows sit at mid-screen unless the scene says otherwise
    if ((s.layout || "photo") === "plate" && !s.custom && !ov.some((o) => o.pos)) ov.forEach((o) => { if (o.type !== "pin" && (o.row ?? 0) >= 0) o.pos = "middle"; });
    ov.forEach((o, k) => {
      o.t0 = resolve(o.at, s.t0, `${where} overlay ${k + 1} (${o.type})`);
      if (o.t0 < s.t0 - 0.2 || o.t0 > Math.min(s.t1, DUR)) report.warnings.push(`${where}: "${o.text || o.type}" is timed at ${o.t0.toFixed(1)}s, outside its scene (${s.t0.toFixed(1)}–${Math.min(s.t1, DUR).toFixed(1)}s)`);
      o.row = o.row ?? (o.type === "chip" ? 1 : 0);
      if (o.strikeAt != null) o.strikeT = resolve(o.strikeAt, s.t0, `${where} strike`);
    });
    ov.forEach((o) => {
      if (o.until != null) o.t1 = resolve(o.until, s.t0, `${where} until`);
      else {
        const next = ov.filter((q) => q !== o && q.type !== "pin" && o.type !== "pin" && q.row === o.row && (q.pos || "top") === (o.pos || "top") && q.t0 > o.t0).sort((a, b) => a.t0 - b.t0)[0];
        o.t1 = next ? next.t0 - 0.05 : s.t1 + 1;
        if (o.row === -1) { const st0 = ov.filter((q) => q.type === "stamp" && q.row === 0 && q.t0 > o.t0).map((q) => q.t0).sort((x, y) => x - y)[0]; if (st0 != null) o.t1 = Math.min(o.t1, st0 - 0.05); }   // a stamp needs the kicker's space
      }
      if (o.sfx !== false) { const d = AUTO_SFX[o._kind || o.type]; if (typeof o.sfx === "string") addEvent(o.t0, o.sfx, o.gain ?? 0.7, true); else if (d) addEvent(o.t0, d[0], d[1], false); }
    });
    s.ov = ov;
    const big = (o) => o.type === "headline" || o.type === "stamp" || o.type === "counter";
    if (i === 0 && !ov.some((o) => big(o) && o.t0 < 2.5)) report.warnings.push("scene 1 has no headline, stamp or counter in the first 2.5 s: the opening needs one big line of text");
    if ((s.layout || "photo") === "plate" && !s.custom && len > 4.5 && !ov.some(big)) report.warnings.push(`${where} is a text-only plate for ${len.toFixed(1)}s with only small labels: add a headline or counter, or use a picture`);
    if (len > 10) report.warnings.push(`${where} stays on one picture for ${len.toFixed(1)}s: split it`);
    report.scenes.push({ n: i + 1, start: +s.t0.toFixed(2), end: +Math.min(s.t1, DUR).toFixed(2), image: s.image || s.custom || s.layout, overlays: ov.map((o) => `${o.t0.toFixed(1)}s ${o.type}: ${o.text || ""}`) });
  });
  {
    const lens = scenes.map((s) => Math.min(s.t1, DUR) - s.t0), mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    if (scenes.length > 2 && mean > 6.5) report.warnings.push(`scenes average ${mean.toFixed(1)}s each: aim for a new picture every 3–5 s`);
    if (Object.keys(custom).length && !scenes.some((s) => s.custom)) report.warnings.push("custom.js exports scenes that story.json never uses");
    const unmarked = [...new Set(scenes.map((s) => s.image).filter((k) => k && credits[k] && !credits[k].shows))];
    if (unmarked.length) report.warnings.push(`pictures not marked real or stand-in: ${unmarked.join(", ")}. Mark each with: node story.mjs images mark <name> <key> --real | --stand-in`);
  }
  for (const ev of story.events || []) addEvent(resolve(ev.at, 0, "events"), ev.sfx, ev.gain ?? 0.7, true);
  events.sort((a, b) => a.t - b.t);
  const kept = [];
  for (const ev of events) {                      // keep the sound bed from getting busy
    const last = kept[kept.length - 1];
    if (!ev.forced && last && ev.t - last.t < 1.0) continue;
    kept.push({ t: ev.t, sfx: ev.sfx, gain: ev.gain });
  }

  // ------------------------------------------------------------ stage + assets
  const st = new ExplainerStage({ id: story.id || "story", title: story.title || document.title, duration: DUR, bg: P.bg, events: kept });
  st.meta.narration = words.map((w) => w.w).join(" ");
  st.meta.bgm = story.bgm || "docu_drone";
  st.meta.thumbnailAt = story.thumbnailAt != null ? resolve(story.thumbnailAt, 0, "thumbnailAt") : Math.min(1.5, DUR / 2);
  st.minimalHud = new URLSearchParams(location.search).get("hud") !== "1";
  document.title = story.title || document.title;

  const imgs = {};
  await Promise.all([...new Set(scenes.map((s) => s.image).filter((k) => k && credits[k]))].map((k) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { imgs[k] = im; res(); };
    im.onerror = () => { report.errors.push(`image file img/${credits[k].file} failed to load`); res(); };
    im.src = "./img/" + credits[k].file;
  })));
  scenes.forEach((s, i) => {
    const im = imgs[s.image]; if (!im) return;
    const short = Math.min(im.width, im.height);
    if (short < 700 && (s.layout || "photo") === "photo") report.warnings.push(`scene ${i + 1}: "${s.image}" is only ${im.width}×${im.height}; it will look soft full-screen (use layout "card" or find a larger one)`);
  });

  const grain = [1, 2, 3].map((seed) => {
    const c = document.createElement("canvas"); c.width = 360; c.height = 640;
    const g = c.getContext("2d"), id = g.createImageData(c.width, c.height), rng = createRng(seed * 97);
    for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (rng() - 0.5) * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0); return c;
  });
  const prng = createRng(1991);
  const FLAKES = Array.from({ length: 160 }, () => ({ x: prng(), y: prng(), r: 1.5 + prng() * 4.5, v: 0.05 + prng() * 0.12, sway: prng() * 6.28 }));

  // ------------------------------------------------------------ drawing
  function layout() {
    const Pt = st.isPortrait, k = Pt ? 1 : 0.8;
    return { P: Pt, W: st.W, H: st.H, s: st.safe, k, head: st.safe.top + (Pt ? 90 : 40), capY: Pt ? st.H * 0.735 : st.safe.bottom - 70 };
  }
  // Draw an image to cover the frame. focus = the point of the picture kept in view (0..1).
  function photo(ctx, img, { fx = 0.5, fy = 0.5, zoom = 1, rot = false, filter = "none", alpha = 1 } = {}) {
    const { W, H } = st, iw = rot ? img.height : img.width, ih = rot ? img.width : img.height;
    const sc = Math.max(W / iw, H / ih) * zoom, dw = iw * sc, dh = ih * sc;
    const ox = clamp(W / 2 - fx * dw, W - dw, 0), oy = clamp(H / 2 - fy * dh, H - dh, 0);
    ctx.save(); ctx.globalAlpha *= alpha; ctx.filter = filter; ctx.translate(ox, oy); ctx.scale(sc, sc);
    if (rot) { ctx.translate(img.height, 0); ctx.rotate(Math.PI / 2); }
    ctx.drawImage(img, 0, 0); ctx.restore();
    // map(u, v): picture fractions -> screen pixels
    return (u, v) => rot ? [ox + (1 - v) * dw, oy + u * dh] : [ox + u * dw, oy + v * dh];
  }
  function shade(ctx, top = 0.7, bottom = 0.8) {
    const { W, H } = st, g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(0,0,0,${top})`); g.addColorStop(0.36, "rgba(0,0,0,0.05)"); g.addColorStop(0.6, "rgba(0,0,0,0.12)"); g.addColorStop(1, `rgba(0,0,0,${bottom})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function vignette(ctx, strength) {
    const { W, H } = st, g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${strength})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function tint(ctx, [color, alpha, mode = "soft-light"]) {
    ctx.save(); ctx.globalCompositeOperation = mode; ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(0, 0, st.W, st.H); ctx.restore();
  }
  function grid(ctx, color = "rgba(140,190,255,0.07)") {
    const { W, H } = st; ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 0; x < W; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 0; y < H; y += 60) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke(); ctx.restore();
  }
  const fit = (ctx, text, size, weight, maxW) => { ctx.save(); ctx.font = `${weight} ${size}px ${FONT}`; const w = ctx.measureText(text).width; ctx.restore(); return w > maxW ? size * maxW / w : size; };
  // Every box and every gap is sized from the real ink of the letters (measured), never from the font size alone:
  // Nastaliq and Devanagari rise and fall much further than Latin capitals.
  const MEAS = document.createElement("canvas").getContext("2d");
  function ink(text, size, weight) {
    MEAS.font = `${weight} ${size}px ${FONT}`; MEAS.direction = dirOf(text); MEAS.textAlign = "center"; MEAS.textBaseline = "middle";
    const m = MEAS.measureText(text), l = m.actualBoundingBoxLeft ?? m.width / 2, r = m.actualBoundingBoxRight ?? m.width / 2;
    return { l, r, w: l + r, up: m.actualBoundingBoxAscent ?? size * 0.5, down: m.actualBoundingBoxDescent ?? size * 0.5 };
  }
  const SIZES = {
    headline: (text, size) => fit(MEAS, spaced(text), size * (RTL.test(text) ? URDU_SCALE : 1), 800, st.safe.w - 30),
    chip: (text, size) => fit(MEAS, spaced(text), size * layout().k * (RTL.test(text) ? URDU_SCALE : 1), 700, st.safe.w - 120),
    stamp: (text, size) => fit(MEAS, spaced(text), size * (RTL.test(text) ? URDU_SCALE : 1), 800, st.safe.w - 140),
  };
  const BOX = { chip: (sz) => ({ padX: sz * 0.55, padY: sz * 0.3, bw: 1.5 }), stamp: (sz) => ({ padX: sz * 0.32, padY: sz * 0.2, bw: sz * 0.07 }) };
  let FIT = [];                                                                       // boxes drawn this frame, for the layout check
  const screenBox = (ctx, x0, y0, x1, y1) => { const m = ctx.getTransform(), ps = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => m.transformPoint(new DOMPoint(x, y))); return { x0: Math.min(...ps.map((p) => p.x)), y0: Math.min(...ps.map((p) => p.y)), x1: Math.max(...ps.map((p) => p.x)), y1: Math.max(...ps.map((p) => p.y)) }; };
  // Text in a box that fits the ink: x is the centre (align "center") or the left edge (align "left"); y is the text's middle line.
  function boxText(ctx, text, x, y, { size, weight = 700, color = "#fff", bg, border, bw = 1.5, radius = 12, padX, padY, dot = null, align = "center", role = "chip", alpha = 1, minUp = 0.42 }) {
    const e = ink(text, size, weight), up = Math.max(e.up, size * minUp), down = Math.max(e.down, size * minUp);
    const rtl = RTL.test(text), dotW = dot ? size * 0.95 : 0, w = e.w + 2 * padX + dotW, h = up + down + 2 * padY;
    const bx = align === "center" ? x - w / 2 : x, by = y - up - padY;
    ctx.save(); ctx.globalAlpha *= clamp(alpha, 0, 1);
    ctx.beginPath(); ctx.roundRect(bx, by, w, h, Math.min(radius, h / 2)); if (bg) { ctx.fillStyle = bg; ctx.fill(); }
    if (border && bw) { ctx.strokeStyle = border; ctx.lineWidth = bw; ctx.stroke(); }
    if (dot) { ctx.beginPath(); ctx.arc(rtl ? bx + w - padX - size * 0.3 : bx + padX + size * 0.3, by + h / 2, size * 0.22, 0, Math.PI * 2); ctx.fillStyle = dot; ctx.fill(); }
    ctx.restore();
    const tx = bx + padX + (rtl ? 0 : dotW) + e.l;
    ctx.save(); ctx.direction = dirOf(text);
    st.drawText(text, tx, y, { size, weight, family: FONT, color, align: "center", baseline: "middle", alpha, role });
    if (alpha > 0.25) FIT.push({ role, text, box: screenBox(ctx, bx, by, bx + w, by + h), ink: screenBox(ctx, tx - e.l, y - e.up, tx + e.r, y + e.down) });
    ctx.restore();
    return { w, h };
  }

  function headline(ctx, text, x, y, { size = 110, color = "#fff", alpha = 1, scale = 1 } = {}) {
    if (alpha <= 0.01) return 0;
    size = SIZES.headline(text, size); text = spaced(text);
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.direction = dirOf(text);
    ctx.save(); ctx.globalAlpha *= alpha; ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.lineWidth = size * 0.16; ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.strokeText(text, 0, 0); ctx.restore();
    st.drawText(text, 0, 0, { size, weight: 800, family: FONT, color, align: "center", baseline: "middle", alpha, role: "headline" });
    ctx.restore(); return size;
  }
  function chip(ctx, text, x, y, { alpha = 1, dot = null, size = 50, check = false, role = "chip" } = {}) {
    if (alpha <= 0.01) return;
    size = SIZES.chip(text, size); text = spaced(text);
    boxText(ctx, text, x, y, { size, weight: 700, ...BOX.chip(size), radius: 12, dot, alpha, role,
      bg: check ? "rgba(12,40,24,0.88)" : "rgba(10,12,16,0.84)", border: check ? "rgba(80,220,140,0.6)" : "rgba(255,255,255,0.28)" });
  }
  function stamp(ctx, text, x, y, t0, t, { size = 130, rot = -0.05, color = P.accent, alpha = 1 } = {}) {
    const p = ramp(t, t0, 0.22); if (p <= 0 || alpha <= 0.01) return;
    size = SIZES.stamp(text, size); text = spaced(text);
    const sc = lerp(1.9, 1, backOut(p));
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
    boxText(ctx, text, 0, 0, { size, weight: 800, color, ...BOX.stamp(size), border: color, bg: "rgba(10,0,0,0.5)", radius: size * 0.12, alpha: p * alpha, role: "stamp", minUp: 0.4 });
    ctx.restore();
  }
  function pulseDot(ctx, x, y, t, t0, r = 16, color = P.accent, alpha = 1) {
    const p = ramp(t, t0, 0.25) * alpha; if (p <= 0) return;
    const ph = ((t - t0) * 1.4) % 1;
    ctx.save(); ctx.globalAlpha *= p * (1 - ph); ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r * (1 + ph * 2.2), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha *= p; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = r; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function fmt(v, o) {
    const n = Math.round(v);
    if (o.format === "year") return n > 0 ? `${n} AD` : `${Math.abs(n === 0 ? 1 : n).toLocaleString("en-US")} BC`;
    const body = o.format === "plain" ? String(n) : n.toLocaleString("en-US");
    return (o.prefix || "") + body + (o.suffix || "");
  }
  const FX = {
    snow(ctx, t, L) { ctx.save(); ctx.fillStyle = "rgba(255,255,255,0.85)"; for (const f of FLAKES) { ctx.globalAlpha = 0.35 + (f.r / 6) * 0.5; ctx.beginPath(); ctx.arc(f.x * L.W + Math.sin(t * 1.3 + f.sway) * 18, ((f.y + t * f.v) % 1) * L.H, f.r, 0, 6.3); ctx.fill(); } ctx.restore(); },
    dust(ctx, t, L) { ctx.save(); ctx.fillStyle = "rgba(255,230,190,0.7)"; for (const f of FLAKES) { ctx.globalAlpha = 0.12 + (f.r / 6) * 0.2; ctx.beginPath(); ctx.arc(((f.x + t * f.v * 0.25) % 1) * L.W, ((f.y + 1 - (t * f.v * 0.3) % 1) % 1) * L.H + Math.sin(t + f.sway) * 12, f.r * 0.7, 0, 6.3); ctx.fill(); } ctx.restore(); },
    scanline(ctx, t, L, s) { const sp = ((t - s.t0) % 4.5) / 4.5, y = lerp(-40, L.H + 40, sp), g = ctx.createLinearGradient(0, y - 120, 0, y + 8); g.addColorStop(0, "rgba(120,200,255,0)"); g.addColorStop(1, "rgba(160,220,255,0.5)"); ctx.fillStyle = g; ctx.fillRect(0, y - 120, L.W, 128); ctx.fillStyle = "rgba(220,240,255,0.9)"; ctx.fillRect(0, y, L.W, 3); },
    frost(ctx, t, L, s) { const fr = ramp(t, s.t0, 3), g = ctx.createRadialGradient(L.W / 2, L.H / 2, Math.min(L.W, L.H) * lerp(0.9, 0.45, fr), L.W / 2, L.H / 2, Math.max(L.W, L.H) * 0.75); g.addColorStop(0, "rgba(220,240,255,0)"); g.addColorStop(1, `rgba(220,240,255,${0.35 * fr})`); ctx.fillStyle = g; ctx.fillRect(0, 0, L.W, L.H); },
    grid(ctx) { grid(ctx); },
  };
  const api = { st, P, clamp, lerp, ramp, win, E, IO, backOut, photo, shade, vignette, tint, grid, headline, chip, stamp, pulseDot, imgs, layout, FONT, resolve };

  // Rows are spaced by the measured ink of what each one holds in this scene (plus the box around chips and stamps),
  // so nothing touches its neighbour in any script.
  function extent(o) {
    const base = o.type === "stamp" ? 130 : o.type === "chip" ? (o.row === -1 ? 38 : 50) : (o.row === 0 ? 112 : 92);
    const L = layout(), raw = (o.size || base) * (o.type === "chip" ? 1 : L.k);
    const text = o.type === "counter" ? fmt(o.to ?? 100, o) + (o.text ? " " + o.text : "") : String(o.text || "");
    if (o.type === "chip" || o.type === "stamp") {
      const sz = SIZES[o.type](text, o.type === "chip" ? (o.size || base) : raw), e = ink(spaced(text), sz, o.type === "stamp" ? 800 : 700), b = BOX[o.type](sz);
      const mu = o.type === "stamp" ? 0.4 : 0.42, tilt = o.type === "stamp" ? (e.w / 2 + b.padX) * Math.abs(Math.sin(o.rot ?? 0.05)) : 0;
      return { up: Math.max(e.up, sz * mu) + b.padY + b.bw + tilt, down: Math.max(e.down, sz * mu) + b.padY + b.bw + tilt };
    }
    const sz = SIZES.headline(text, raw), e = ink(spaced(text), sz, 800), stroke = sz * 0.08;
    return { up: e.up + stroke, down: e.down + stroke };
  }
  function rowExtents(s) {
    if (s._ext) return s._ext;
    const L = layout(), ext = Array.from({ length: 5 }, () => ({ up: 41 * L.k, down: 41 * L.k, set: false }));
    let kick = null;
    for (const o of s.ov) {
      if (o.type === "pin") continue;
      const e = extent(o);
      if (o.row < 0) { kick = kick ? { up: Math.max(kick.up, e.up), down: Math.max(kick.down, e.down) } : e; continue; }
      const r = ext[Math.min(o.row, 4)];
      if (!r.set) { r.up = e.up; r.down = e.down; r.set = true; } else { r.up = Math.max(r.up, e.up); r.down = Math.max(r.down, e.down); }
    }
    return (s._ext = { rows: ext, kick });
  }
  function rowsY(L, s) {
    const { rows, kick } = s ? rowExtents(s) : { rows: Array.from({ length: 5 }, () => ({ up: 56, down: 41 })), kick: null };
    const gap = 20 * L.k, kickY = L.s.top + 44;
    const ys = [Math.max(L.head + 76 * L.k, kick ? kickY + kick.down + gap + rows[0].up : 0, L.s.top + rows[0].up + 8)];
    for (let r = 1; r < 5; r++) ys.push(ys[r - 1] + rows[r - 1].down + gap + rows[r].up);
    return ys;
  }
  function drawBg(ctx, s, t, L) {
    const img = imgs[s.image], len = Math.max(0.5, Math.min(s.t1, DUR) - s.t0), p = clamp((t - s.t0) / len), q = IO(p);
    const a = s.move.from || {}, b = { ...a, ...(s.move.to || {}) }, f = s.focus || [0.5, 0.5];
    const zoom = lerp(a.zoom ?? 1.05, b.zoom ?? 1.12, q), fx = lerp(a.fx ?? f[0] + (a.dx || 0), b.fx ?? f[0] + (b.dx || 0), q), fy = lerp(a.fy ?? f[1] + (a.dy || 0), b.fy ?? f[1] + (b.dy || 0), q);
    const rot = !!(s.rotatePortrait && L.P), mode = s.layout || "photo";
    s._map = null;
    if (s.custom) { ctx.fillStyle = "#0d0f12"; ctx.fillRect(0, 0, L.W, L.H); if (img) photo(ctx, img, { zoom: 1.2, filter: "grayscale(1) blur(18px) brightness(0.25)" }); custom[s.custom](ctx, t, L, { ...api, scene: s, local: t - s.t0, progress: p }); }
    else if (mode === "plate") { ctx.fillStyle = "#0a0d13"; ctx.fillRect(0, 0, L.W, L.H); if (img) photo(ctx, img, { zoom: 1.25, filter: "grayscale(0.8) blur(22px) brightness(0.3)" }); grid(ctx); }
    else if (mode === "card" && img) {
      photo(ctx, img, { zoom: 1.3, filter: "blur(28px) brightness(0.32) saturate(0.7)" });
      // The picture fills the whole width between the lowest text row and the top of the captions, with a clear gap to both.
      const used = Math.max(0, ...s.ov.filter((o) => o.type !== "pin" && o.pos !== "middle").map((o) => Math.min(o.row, 4)));
      const cTop = rowsY(L, s)[used] + rowExtents(s).rows[used].down + 36 * L.k, cBot = captionTop(L) - 36 * L.k;
      const maxW = L.P ? L.W - 2 * 28 : L.W * 0.5, maxH = L.P ? cBot - cTop : L.H * 0.62;
      // A tall picture is usually a person: never trim its top or bottom (heads get cut), and let the slow zoom
      // grow downward from the top. Wide pictures may lose a little at the sides to fill the space.
      const ar = img.width / img.height, tall = ar < 1, crop = s.whole || tall ? 1 : 1.25, cw = Math.min(maxW, maxH * ar * crop), ch = Math.min(maxH, cw / ar * crop), ccx = L.W / 2, ccy = L.P ? (cTop + cBot) / 2 : L.H * 0.56;
      s._card = { x0: ccx - cw / 2, y0: ccy - ch / 2, x1: ccx + cw / 2, y1: ccy + ch / 2 };
      ctx.save(); ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 40; ctx.fillStyle = "#111"; ctx.fillRect(ccx - cw / 2, ccy - ch / 2, cw, ch); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(ccx - cw / 2, ccy - ch / 2, cw, ch); ctx.clip(); ctx.filter = s.grade.filter || "none";
      const cov = Math.max(cw / img.width, ch / img.height), z = lerp(a.zoom ?? 1.0, b.zoom ?? 1.08, q), dw = img.width * cov * z, dh = img.height * cov * z;      // cover the frame, cropping a little
      const cfy = s.focus ? fy : tall ? 0.2 : fy;
      const ox = clamp(ccx - fx * dw, ccx + cw / 2 - dw, ccx - cw / 2), oy = clamp(ccy - cfy * dh, ccy + ch / 2 - dh, ccy - ch / 2);
      ctx.drawImage(img, ox, oy, dw, dh); ctx.restore();
      ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 3; ctx.strokeRect(ccx - cw / 2, ccy - ch / 2, cw, ch); ctx.restore();
      s._map = (u, v) => [ox + u * dw, oy + v * dh];
    } else if (img) {
      s._map = photo(ctx, img, { rot, fx, fy, zoom, filter: s.grade.filter || "none" });
      if (s.grade.tint) tint(ctx, s.grade.tint);
      const sh = s.shade || [0.7, 0.8]; shade(ctx, sh[0], sh[1]);
    }
    for (const name of s.fx || []) if (FX[name]) FX[name](ctx, t, L, s);
    // pins ride on the picture
    for (const o of s.ov) if (o.type === "pin" && s._map) {
      const al = win(t, o.t0, Math.min(o.t1, s.t1), 0.25, 0.25); if (al <= 0) continue;
      const [x, y] = s._map(o.x, o.y), c = col(o.color, P.accent);
      pulseDot(ctx, x, y, t, o.t0, 14 * L.k, c, al);
      if (o.ring !== false) { ctx.save(); ctx.globalAlpha *= al; ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.setLineDash([16, 12]); ctx.beginPath(); ctx.arc(x, y, (o.radius || 70) * L.k * lerp(1.6, 1, E(ramp(t, o.t0, 0.35))), 0, 6.3); ctx.stroke(); ctx.restore(); }
    }
  }
  function drawFg(ctx, s, t, L) {
    const x = L.W / 2, rows = rowsY(L, s), kick = L.s.top + 44;
    for (const o of s.ov) {
      if (o.type === "pin") { if (o.label && s._map) { const al = win(t, o.t0, Math.min(o.t1, s.t1)); const [px, py] = s._map(o.x, o.y); chip(ctx, o.label, clamp(px, L.s.left + 200, L.s.right - 200), py + (o.labelDy ?? 120) * L.k, { alpha: al, dot: col(o.color, P.accent), size: 38, role: "pin" }); } continue; }
      const al = win(t, o.t0, o.t1, o.type === "stamp" ? 0.01 : 0.25, 0.22); if (al <= 0) continue;
      const base = o.pos === "middle" ? L.H * 0.36 - (L.head + 76) : 0;
      const y = (o.row === -1 ? kick : rows[Math.min(o.row, rows.length - 1)]) + base + (o.dy || 0);
      if (o.type === "headline" || o.type === "counter") {
        let text = o.text, color = col(o.color, "#fff");
        if (o.type === "counter") { const q = IO(ramp(t, o.t0 + 0.1, o.dur || 2)); text = fmt(lerp(o.from ?? 0, o.to ?? 100, q), o) + (o.text ? " " + o.text : ""); if (q >= 1 && o.doneColor !== false) color = col(o.doneColor || "highlight"); }
        const pIn = ramp(t, o.t0, 0.3), size = headline(ctx, text, x, y, { size: (o.size || (o.row === 0 ? 112 : 92)) * L.k, color, alpha: al, scale: lerp(o.punch ? 1.3 : 1.06, 1, o.punch ? backOut(pIn) : E(pIn)) });
        if (o.strikeT != null && t >= o.strikeT) { ctx.save(); ctx.font = `800 ${size}px ${FONT}`; ctx.direction = dirOf(text); const w = ctx.measureText(spaced(text)).width, q = E(ramp(t, o.strikeT, 0.3)); ctx.globalAlpha *= al; ctx.strokeStyle = P.accent; ctx.lineWidth = Math.max(8, size * 0.11); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - w / 2 - 12, y + size * 0.12); ctx.lineTo(x - w / 2 - 12 + (w + 24) * q, y - size * 0.12); ctx.stroke(); ctx.restore(); }
      } else if (o.type === "chip") chip(ctx, o.text, x, y, { alpha: al, dot: o.dot ? col(o.dot) : null, size: o.size || (o.row === -1 ? 38 : 50), check: o._check });
      else if (o.type === "stamp") {
        const c = col(o.color, P.accent); stamp(ctx, o.text, x, y, o.t0, t, { size: (o.size || 130) * L.k, rot: o.rot ?? -0.05, color: c, alpha: al });
        if (o.strikeT != null && t >= o.strikeT) { const q = E(ramp(t, o.strikeT, 0.3)), w = L.s.w * 0.62; ctx.save(); ctx.globalAlpha *= al; ctx.strokeStyle = P.accent; ctx.lineWidth = 14; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - w / 2, y + 34); ctx.lineTo(x - w / 2 + w * q, y - 14); ctx.stroke(); ctx.restore(); }
      }
    }
    const cr = credits[s.image];
    // Honesty labels are drawn by the engine, not left to the story file: a stand-in picture always says so.
    const tag = spaced([story.notice, cr && cr.shows === "stand-in" ? (typeof s.label === "string" && s.label.trim() ? s.label : cr.label || "ILLUSTRATIVE PHOTO") : null].filter(Boolean).map(localLabel).join("  ·  ").toUpperCase());
    const cy0 = L.P ? L.H * 0.83 : L.s.bottom - 8, tsz = fit(ctx, tag, 36 * L.k * (RTL.test(tag) ? URDU_SCALE : 1), 700, L.s.w - 60);
    if (tag) boxText(ctx, tag, L.s.left, (L.P ? cy0 - tsz * 0.8 : cy0 - tsz * 2.6) + tsz * 0.8, { size: tsz, weight: 700, padX: tsz * 0.5, padY: tsz * 0.28, radius: 10, bg: "rgba(10,12,16,0.86)", border: "rgba(255,212,0,0.75)", dot: P.highlight, align: "left", role: "label" });
    if (cr && s.credit !== false && (s.credit || cr.attribution_required)) {
      st.drawText(`Photo: ${cr.credit_line}`.slice(0, 78), L.s.left, L.P && tag ? cy0 + tsz * 1.5 : cy0, { size: 26 * L.k, weight: 600, family: FONT, color: "rgba(255,255,255,0.78)", align: "left", baseline: "middle", alpha: win(t, s.t0 + 0.3, Math.min(s.t1, DUR) - 0.1), role: "credit" });
    }
  }
  const CAP = { size: 70, ...(story.captions || {}) };
  function capLayout(cue, L) {
    const size = L.P ? CAP.size : CAP.size * 0.82, ws = cue.words.map((i) => ({ ...words[i], txt: words[i].w.toUpperCase() }));
    const gap = size * (ws.some((w) => RTL.test(w.txt)) ? 0.4 : 0.28), maxW = L.s.w - 40;
    MEAS.font = `800 ${size}px ${FONT}`; MEAS.textBaseline = "middle"; const ms = ws.map((w) => MEAS.measureText(w.txt)), widths = ms.map((m) => m.width);
    const lines = [[]]; let cur = 0;
    ws.forEach((w, i) => { if (cur + widths[i] > maxW && lines[lines.length - 1].length) { lines.push([]); cur = 0; } lines[lines.length - 1].push(i); cur += widths[i] + gap; });
    const lh = Math.max(size * 1.12, ...ms.map((m) => (m.actualBoundingBoxAscent ?? size / 2) + (m.actualBoundingBoxDescent ?? size / 2) + size * 0.12));
    const up = Math.max(size * 0.5, ...ms.map((m) => m.actualBoundingBoxAscent ?? size / 2)) + size * 0.1;
    return { size, ws, widths, gap, lines, lh, top: L.capY - ((lines.length - 1) * lh) / 2 - up };
  }
  let CAPTOP = null;   // the highest any caption reaches in this video: pictures stop above it
  function captionTop(L) {
    if (CAPTOP == null) CAPTOP = story.captions === false ? L.H * 0.78 : Math.min(L.capY - 40, ...cues.captions.map((c) => capLayout(c, L).top));
    return CAPTOP;
  }
  function captions(ctx, t, L) {
    if (story.captions === false) return;
    const cue = cues.captions.find((c) => t >= c.start && t < c.end); if (!cue) return;
    const enter = E(ramp(t, cue.start, 0.12)), a = Math.min(enter, clamp((cue.end - t) / 0.1));
    const { size, ws, widths, gap, lines, lh } = capLayout(cue, L);
    const y0 = L.capY - ((lines.length - 1) * lh) / 2 + lerp(14, 0, enter);
    lines.forEach((ln, li) => {
      const total = ln.reduce((sum, i) => sum + widths[i], 0) + gap * (ln.length - 1); let x = L.W / 2 - total / 2; const y = y0 + li * lh;
      // Urdu (and any right-to-left script) reads from the right: lay the words out in reverse
      for (const i of (ln.some((k) => RTL.test(ws[k].txt)) ? [...ln].reverse() : ln)) {
        const w = ws[i], active = t >= w.s && t < Math.max(w.e, w.s + 0.12);
        ctx.save(); ctx.globalAlpha = a; ctx.font = `800 ${size}px ${FONT}`; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = size * 0.2; ctx.strokeStyle = "rgba(0,0,0,0.92)"; ctx.strokeText(w.txt, x, y); ctx.restore();
        st.drawText(w.txt, x, y, { size, weight: 800, family: FONT, baseline: "middle", align: "left", color: active ? P.highlight : "#fff", alpha: a, role: "caption" });
        x += widths[i] + gap;
      }
    });
  }

  const LOOK = { grain: 0.07, vignette: 0.45, drift: true, progress: true, fadeOut: 0.7, ...(story.look || {}) };
  // Layout check: text never spills out of its box, and no headline, stamp, chip or caption touches a picture card.
  window.STORY_FIT = (t) => {
    window.seekTo(t);
    const out = [], card = FIT.card, hit = (a, b, m) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.y0 < b.y1 - m && a.y1 > b.y0 + m;
    for (const f of FIT.boxes) if (f.ink.x0 < f.box.x0 - 1 || f.ink.x1 > f.box.x1 + 1 || f.ink.y0 < f.box.y0 - 1 || f.ink.y1 > f.box.y1 + 1) out.push(`"${f.text}" (${f.role}) spills out of its box`);
    if (card) {
      for (const f of FIT.boxes) if (f.role !== "pin" && f.role !== "label" && hit(f.box, card, 2)) out.push(`the ${f.role} "${f.text}" touches the picture`);
      for (const x of st.frameTexts) if (["headline", "caption"].includes(x.role) && hit(x, card, 2)) out.push(`the ${x.role} "${x.text}" touches the picture`);
    }
    return out;
  };
  st.start((t) => {
    const ctx = st.ctx, L = layout();
    FIT = []; FIT.boxes = FIT; FIT.card = null;
    ctx.fillStyle = P.bg; ctx.fillRect(0, 0, L.W, L.H);
    let idx = scenes.findIndex((s) => t >= s.t0 && t < s.t1); if (idx < 0) idx = t < scenes[0].t0 ? 0 : scenes.length - 1;
    const s = scenes[idx], into = t - s.t0, cut = s.cut || "fade", xf = cut === "hard" || cut === "flash" ? 0 : (s.fade ?? 0.45);
    const cam = LOOK.drift ? { zoom: 1 + 0.012 * Math.sin(t * 0.6), x: Math.sin(t * 0.37) * 6, y: Math.cos(t * 0.29) * 6, shake: 0, t } : { zoom: 1, t };
    st.useCamera(cam, () => {
      if (idx > 0 && into < xf) { drawBg(ctx, scenes[idx - 1], t, L); ctx.save(); ctx.globalAlpha = E(into / xf); drawBg(ctx, s, t, L); ctx.restore(); }
      else drawBg(ctx, s, t, L);
    });
    if (cut === "flash" && idx > 0 && into < 0.35) { ctx.save(); ctx.globalAlpha = 0.55 * (1 - into / 0.35); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, L.W, L.H); ctx.restore(); }
    if (LOOK.grain) { ctx.save(); ctx.globalAlpha = LOOK.grain; ctx.globalCompositeOperation = "overlay"; ctx.drawImage(grain[Math.floor(t * 12) % 3], 0, 0, L.W, L.H); ctx.restore(); }
    if (LOOK.vignette) vignette(ctx, LOOK.vignette);
    const out = LOOK.fadeOut ? ramp(t, DUR - LOOK.fadeOut, LOOK.fadeOut) : 0;
    if (out > 0) { ctx.save(); ctx.globalAlpha = out; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, L.W, L.H); ctx.restore(); }
    FIT.card = into >= xf && (s.layout || "photo") === "card" ? s._card : null;     // judged once the cut has finished
    ctx.save(); ctx.globalAlpha = (idx > 0 ? E(clamp(into / 0.3)) : 1) * (1 - out); drawFg(ctx, s, t, L); ctx.restore();
    if (out < 0.5) captions(ctx, t, L);
    if (LOOK.progress) { ctx.save(); ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fillRect(0, 0, L.W, 8); ctx.fillStyle = P.accent; ctx.fillRect(0, 0, L.W * clamp(t / DUR), 8); ctx.restore(); }
  });
  window.STORY_READY = true;
}
