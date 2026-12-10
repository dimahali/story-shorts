#!/usr/bin/env node
// Check or render one story:
//   node tools/build.mjs <project> --check     validate timings + layout, write out/preview.jpg (no render, ~30 s)
//   node tools/build.mjs <project>             everything above, then mix the audio, render the MP4 and inspect it
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

import { HOME, VENDOR, findProject, prepareEnv } from "./env.mjs";
const tools = await prepareEnv();
const PY = tools.python;
const { startStaticServer, REPO_ROOT } = await import("../vendor/explainer-video/core/render/server.mjs");
const { launchHeadlessBrowser, resolveTargetUrl } = await import("../vendor/explainer-video/core/render/browser.mjs");
const { runReadcheck } = await import("../vendor/explainer-video/core/render/readcheck.mjs");
const { renderExplainer } = await import("../vendor/explainer-video/core/render/render-video.mjs");

const args = process.argv.slice(2);
const text = (f) => fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "");            // Windows editors may add a byte-order mark
const json = (f) => { try { return JSON.parse(text(f)); } catch (e) { die(`${path.basename(f)} is not valid JSON: ${e.message}`); } };
const die = (m) => { console.error("\nBUILD STOPPED: " + m); process.exit(1); };
if (!PY || !tools.ffmpeg) die("this folder is not set up yet. Run: node story.mjs setup");
const proj = findProject(args[0]);
if (!proj) die(`no project "${args[0] || ""}" (looked for projects/${args[0] || "<name>"}/story.json)`);
// the page loads the engine from ./kit: a plain copy, refreshed on every build (no symlinks, so it works on Windows)
const kit = path.join(proj, "kit");
try { if (fs.lstatSync(kit).isSymbolicLink()) fs.unlinkSync(kit); } catch {}
fs.cpSync(path.join(HOME, "engine"), kit, { recursive: true, force: true });
fs.copyFileSync(path.join(HOME, "engine", "index.template.html"), path.join(proj, "index.html"));
const checkOnly = args.includes("--check");
const aspect = args.includes("--aspect") ? args[args.indexOf("--aspect") + 1] : "9:16";
const html = path.join(proj, "index.html"), out = path.join(proj, "out");
for (const f of ["story.json", "index.html", "narration.txt"]) if (!fs.existsSync(path.join(proj, f))) die(`${f} is missing in ${proj}`);
if (!fs.existsSync(path.join(proj, "cues.json")) || !fs.existsSync(path.join(out, "voice.wav"))) die("no narration yet: run: node story.mjs narrate <name>");
{
  const crypto = await import("node:crypto");
  const want = crypto.createHash("sha1").update(text(path.join(proj, "narration.txt")).replace(/\r\n/g, "\n").trim(), "utf8").digest("hex").slice(0, 16);
  const have = json(path.join(proj, "cues.json")).script;
  if (have && have !== want) die("narration.txt changed after it was recorded. Run: node story.mjs narrate <name>");
}
json(path.join(proj, "story.json"));
// The fact check is part of the video: no sources, no build.
const factNotes = [];
{
  const f = path.join(proj, "research", "facts.md");
  const rows = (fs.existsSync(f) ? text(f) : "").split(/\r?\n/).filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|?\s*$/.test(l));
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  const vcol = rows.length ? cells(rows.shift()).findIndex((c) => /verdict|status/i.test(c)) : -1;      // judge a claim by its verdict cell, not by words in its notes
  for (let i = rows.length - 1; i >= 0; i--) if (/claim/i.test(rows[i]) && /verdict|status/i.test(rows[i]) && /source/i.test(rows[i]) && !/https?:/.test(rows[i])) rows.splice(i, 1);   // header rows of further tables
  const verdict = (l) => (vcol >= 0 ? cells(l)[vcol] || "" : l);
  const isUrl = (l) => /https?:\/\/\S+\.\S+/.test(l), open = (l) => /unchecked|unverified|uncertain|disputed|not confirmed|unconfirmed/i.test(verdict(l));
  if (!rows.length) die("research/facts.md has no claims in its table. Fact-check the script first (AGENTS.md step 2): one row per claim, with the web address of the source.");
  const bare = rows.filter((l) => !isUrl(l) && !/unchecked|removed/i.test(verdict(l)));
  if (!rows.some(isUrl) && bare.length) die("research/facts.md names no web address. Every checked claim needs the full link (https://…) of the page that confirms it, so the user can re-check it. A publication name alone is not a source.");
  if (bare.length) factNotes.push(`${bare.length} claim(s) in research/facts.md have no source link (https://…): ` + bare.slice(0, 4).map((l) => '"' + l.split("|").map((c) => c.trim()).filter((c) => c.length > 3)[0]?.slice(0, 50) + '"').join(", "));
  const unsure = rows.filter(open);
  if (unsure.length) factNotes.push(`${unsure.length} claim(s) are not confirmed. The narration must say so in plain words and upload.md must repeat it. If the story itself is unconfirmed, set "notice": "UNVERIFIED STORY" in story.json`);
}
const py = (code, ...a) => execFileSync(PY, ["-c", code, ...a], { cwd: path.join(HOME, "tools"), encoding: "utf8" });
const SHEET = "import sys,json\nfrom _common import sheet\nitems=json.loads(sys.argv[1]); sheet([tuple(i) for i in items], sys.argv[2], cols=int(sys.argv[3]), cell=270, label_h=60)";

const cr0 = fs.existsSync(path.join(proj, "img", "credits.json")) ? json(path.join(proj, "img", "credits.json")) : {};
const LUMA_OPEN = 40, LUMA_ANY = 20;
const browser = await launchHeadlessBrowser();
try {
  // 1. Load the page, read the resolved timeline, stop on any mistake in story.json.
  const r = resolveTargetUrl(html, "", REPO_ROOT);
  const srv = await startStaticServer({ rootDir: REPO_ROOT, extraMount: r.extraMount });
  const W = aspect === "9:16" ? 1080 : 1920, H = aspect === "9:16" ? 1920 : 1080;
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 0.5 })).newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(`${srv.baseUrl}${r.urlPath}?aspect=${aspect}&capture=1`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.STORY_READY === true || window.STORY_REPORT?.errors?.length, null, { timeout: 30000 }).catch(() => {});
  const rep = await page.evaluate(() => window.STORY_REPORT || null);
  if (rep?.errors?.length) die(rep.errors.map((e) => "\n  ✗ " + e).join(""));
  if (pageErrors.length) die("the page threw an error:\n  " + pageErrors.join("\n  "));
  if (!rep) die("the page did not start (is the kit link in place?)");
  console.log("TIMELINE");
  for (const s of rep.scenes) { console.log(`  scene ${s.n}  ${s.start.toFixed(1)}–${s.end.toFixed(1)}s  ${s.image}`); for (const o of s.overlays) console.log(`      ${o}`); }
  const meta = await page.evaluate(() => ({ ...window.EXPLAINER_META }));
  rep.warnings.push(...factNotes);
  // Hook and retention: viewers decide in the first 1–3 s whether to swipe. These are the measurable parts.
  {
    const cues = json(path.join(proj, "cues.json")), sents = cues.sentences || [], words = cues.words || [];
    const hookW = [], s1 = sents[0], s2 = sents[1];
    if (s1) {
      const n1 = s1.text.split(/\s+/).length;
      if (s1.end > 3.2) hookW.push(`HOOK: the first sentence runs until ${s1.end.toFixed(1)}s (${n1} words). Land the hook by ~3 s: 4–12 words, cut everything else to sentence two`);
      if (s1.t > 0.4) hookW.push(`HOOK: the voice starts at ${s1.t.toFixed(1)}s. Start speaking at once; silence at the start is a swipe`);
      if (/^\s*(hi|hello|hey|welcome|did you know|have you ever|in this video|today,? (we|i)|so|let me tell|this is the story of|once upon)\b/i.test(s1.text)
          || /^\s*(नमस्ते|नमस्कार|दोस्तों|स्वागत|क्या आप जानते|क्या आपने कभी|आज हम|आज की इस|इस वीडियो|एक बार की बात|السلام|اسلام علیکم|دوستو|خوش آمدید|کیا آپ جانتے|کیا آپ نے کبھی|آج ہم|اس ویڈیو|ایک دفعہ کا ذکر)/.test(s1.text))
        hookW.push(`HOOK: the first sentence opens with a warm-up ("${s1.text.slice(0, 40)}…"). Open on the most surprising concrete fact or the outcome instead`);
    }
    const early = sents.filter((s) => s.t < 4.5).map((s) => s.text).join(" ");
    if (/\b(confirm|verif|viral|quora|reddit|shared online|allegedly|disclaimer|according to)\w*/i.test(early)
        || /(वायरल|पुष्टि|सत्यापित|कोरा|कथित तौर|وائرل|تصدیق|کورا|مبینہ طور)/.test(early))
      hookW.push("HOOK: framing or source talk (viral / unconfirmed / Quora …) is spoken in the first 4.5 s. Keep the hook first; put one short framing line after it (the UNVERIFIED tag stays on screen anyway)");
    if (s1 && s2 && s2.t - s1.end > 1.0) hookW.push(`HOOK: ${(s2.t - s1.end).toFixed(1)}s pause between the first two sentences. Keep the opening tight: no [pause] before sentence three`);
    // longest stretch with nothing new on screen (no cut, no overlay landing)
    const beats = [0, ...rep.scenes.flatMap((s) => [s.start, ...s.overlays.map((o) => parseFloat(o))]), meta.duration].filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
    let gap = 0, gapAt = 0; for (let i = 1; i < beats.length; i++) if (beats[i] - beats[i - 1] > gap) { gap = beats[i] - beats[i - 1]; gapAt = beats[i - 1]; }
    if (gap > 4.5) hookW.push(`RETENTION: nothing new appears on screen for ${gap.toFixed(1)}s from ${gapAt.toFixed(1)}s. Add a cut or an overlay every 2–4 s`);
    const dur = meta.duration;
    if (dur > 58) hookW.push(`RETENTION: the video is ${dur.toFixed(0)}s. Completion falls with length: aim for 30–50 s; cut a beat`);
    const last = sents[sents.length - 1];
    if (last && words.length && dur - last.end > 3.2) hookW.push(`RETENTION: ${(dur - last.end).toFixed(1)}s after the last word. End on the payoff and let it loop (tail ≤ 1.5 s)`);
    console.log(`HOOK  first sentence ${s1 ? s1.t.toFixed(1) + "–" + s1.end.toFixed(1) + "s" : "?"} · first big text ${(rep.scenes[0]?.overlays.map((o) => parseFloat(o)).sort((a, b) => a - b)[0] ?? NaN).toFixed(1)}s · longest quiet stretch ${gap.toFixed(1)}s · length ${dur.toFixed(0)}s`);
    rep.warnings.push(...hookW);
  }
  // Accuracy and script craft: every number must be sourced, numbers on screen must be spoken or sourced,
  // sentences must be speakable in one breath, no hype words, a speaking rate people can follow.
  {
    const cues = json(path.join(proj, "cues.json")), sents = cues.sentences || [], words = cues.words || [];
    const story = json(path.join(proj, "story.json"));
    const lang = story.language || "en";
    const ascii = (x) => String(x ?? "").replace(/[\u0966-\u096F]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) - 0x6F0).replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) - 0x660);
    const nums = (x) => ascii(x).replace(/https?:\/\/\S+/g, " ").replace(/(\d)[,\u066C](?=\d{3}(\D|$))/g, "$1").match(/\d+(?:\.\d+)?/g) || [];
    const ff = path.join(proj, "research", "facts.md");
    const factN = new Set(nums(fs.existsSync(ff) ? text(ff) : ""));
    const spoken = text(path.join(proj, "narration.txt")).replace(/\[(pause|beat)\]/gi, " ");
    const spokenN = new Set(nums(spoken));
    const scriptW = [];
    const unsourced = [...spokenN].filter((n) => !factN.has(n));
    if (unsourced.length) scriptW.push(`ACCURACY: the narration says ${unsourced.slice(0, 6).join(", ")} but research/facts.md has no row with ${unsourced.length > 1 ? "these numbers" : "this number"}. Every number (date, age, count, distance) needs a checked, linked row`);
    const screen = [];
    for (const sc of story.scenes || []) for (const o of sc.overlays || []) {
      for (const t of [o.text, o.label, o.type === "counter" ? o.to : null, ...(o.items || []).map((i) => i.text)]) if (t != null && t !== "") screen.push(String(t));
    }
    const offScript = [...new Set(screen.flatMap((t) => nums(t)))].filter((n) => !spokenN.has(n) && !factN.has(n));
    if (offScript.length) scriptW.push(`ACCURACY: on-screen text shows ${offScript.slice(0, 6).join(", ")}, which is neither spoken nor in research/facts.md. Text on screen may only repeat checked facts`);
    const HYPE = /\b(incredible|unbelievable|mind[- ]?blowing|shocking|insane|jaw[- ]?dropping|you won'?t believe|like and subscribe|smash (that|the) like|subscribe)\b/i;
    const hype = sents.filter((x) => HYPE.test(x.text)).map((x) => x.text.match(HYPE)[0]);
    if (hype.length) scriptW.push(`SCRIPT: hype or channel talk ("${[...new Set(hype)].join('", "')}"). Show the fact that makes it surprising instead; no subscribe requests inside the story`);
    // Hindi and Urdu: one script throughout, Urdu letters (not Arabic look-alikes), nothing left untranslated.
    if (lang === "hi" || lang === "ur") {
      const LATIN = /[A-Za-z]{2,}/, DEVA = /[\u0900-\u097F]/, ARAB = /[\u0600-\u06FF]/;
      const other = lang === "hi" ? ARAB : DEVA, otherName = lang === "hi" ? "Urdu" : "Hindi";
      const shown = [...screen, /^\s*unverified story\s*$/i.test(story.notice || "") ? "" : story.notice || ""].filter(Boolean);   // the standard notice is translated by the engine
      const latinScreen = shown.filter((t) => LATIN.test(t));
      if (latinScreen.length) scriptW.push(`LANGUAGE: on-screen text in English letters: "${latinScreen.slice(0, 4).join('", "')}". Translate it, or write the word in ${lang === "hi" ? "Devanagari (ट्रक)" : "Urdu script (ٹرک)"} if people say it in English`);
      const KNOWN = new Set(["ILLUSTRATIVE PHOTO", "SAME MODEL", "SIMILAR INSECT", "SIMILAR SPECIES", "REPLICA", "MODEL", "SAME PLACE TODAY", "ILLUSTRATION", "UNVERIFIED STORY"]);
      const used = new Set((story.scenes || []).map((sc) => sc.image).filter(Boolean));
      const labels = [...(story.scenes || []).map((sc) => sc.label), ...[...used].map((k) => cr0[k]?.shows === "stand-in" ? cr0[k].label : null)]
        .filter((l) => typeof l === "string" && LATIN.test(l) && !KNOWN.has(l.trim().toUpperCase()));
      if (labels.length) scriptW.push(`LANGUAGE: stand-in label in English: "${[...new Set(labels)].slice(0, 3).join('", "')}". Give those scenes a "label" in the narration's language (standard labels are translated automatically)`);
      const mixed = shown.filter((t) => other.test(t));
      if (mixed.length) scriptW.push(`LANGUAGE: on-screen text in ${otherName} script: "${mixed.slice(0, 3).join('", "')}". Use the narration's script`);
      const latinSpoken = [...new Set(spoken.match(/[A-Za-z][A-Za-z'-]+/g) || [])];
      if (latinSpoken.length) scriptW.push(`LANGUAGE: the narration has words in English letters (${latinSpoken.slice(0, 5).join(", ")}). Write names and loanwords in ${lang === "hi" ? "Devanagari" : "Urdu script"}: the voice and the captions then handle them correctly`);
      if (other.test(spoken)) scriptW.push(`LANGUAGE: the narration contains ${otherName} letters. Write the whole script in ${lang === "hi" ? "Devanagari" : "Urdu script"}`);
      if (lang === "ur") {
        const arabic = [...new Set([spoken, ...shown].join(" ").match(/[\u0643\u064A\u0649]/g) || [])];
        if (arabic.length) scriptW.push(`LANGUAGE: Arabic letters ${arabic.join(" ")} instead of the Urdu ک / ی. They look and sound wrong in Urdu: replace them`);
      }
    }
    const nw = (t) => String(t).trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
    const big = (story.scenes || []).flatMap((sc) => (sc.overlays || []).filter((o) => (o.type === "headline" || o.type === "stamp") && o.text));
    const longText = [...big.filter((o) => nw(o.text) > (lang === "ur" ? 4 : 5)).map((o) => o.text),
      ...(story.scenes || []).flatMap((sc) => (sc.overlays || []).filter((o) => o.type === "chip" && o.text && nw(o.text) > 6).map((o) => o.text))];
    if (longText.length) scriptW.push(`SCREEN: on-screen text too long to read at a glance: "${longText.slice(0, 3).join('", "')}". headlines and stamps 1–4 words (Urdu 1–3), chips up to 6; the captions carry the rest`);
    const maxWords = lang === "en" ? 18 : 22;
    let longest = 0;
    for (const x of sents.slice(1)) {
      const n = x.text.split(/\s+/).filter(Boolean).length, d = x.end - x.t; longest = Math.max(longest, d);
      if (n > maxWords || d > 5.8) scriptW.push(`SCRIPT: the sentence at ${x.t.toFixed(1)}s runs ${d.toFixed(1)}s (${n} words): "${x.text.slice(0, 60)}…". Split it: one idea per sentence, 6–14 words`);
    }
    const talk = words.length ? words[words.length - 1].e - words[0].s : 0;
    const wpm = talk > 5 ? Math.round(words.length / talk * 60) : 0;
    if (lang !== "hi" && wpm > 178) scriptW.push(`SCRIPT: ${wpm} words per minute is hard to follow. Cut words, or slow the voice ("voice": {"rate": "-5%"})`);
    if (wpm && wpm < 120) scriptW.push(`SCRIPT: ${wpm} words per minute feels slow on a Short. Cut pauses ("pacing": 0.85) or speed up the voice ("rate": "+8%")`);
    console.log(`SCRIPT ${words.length} words · ${wpm} wpm · longest sentence ${longest.toFixed(1)}s · numbers sourced ${spokenN.size - unsourced.length}/${spokenN.size}`);
    rep.warnings.push(...scriptW);
  }
  // how bright is each picture scene? (a near-black opening loses the viewer before the first word)
  for (const s of rep.scenes) {
    if (!cr0[s.image]) continue;
    await page.evaluate((x) => window.seekTo(x), Math.min(s.end - 0.05, s.start + 0.9));
    s.luma = await page.evaluate(() => { const c = document.querySelector("canvas"), o = document.createElement("canvas"); o.width = 54; o.height = 96; const g = o.getContext("2d"); g.drawImage(c, 0, 0, 54, 96); const d = g.getImageData(0, 14, 54, 52).data; let v = 0; for (let i = 0; i < d.length; i += 4) v += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return v / (d.length / 4); });
    if (s.n === 1 && s.luma < LUMA_OPEN) rep.warnings.push(`scene 1 is very dark (brightness ${s.luma.toFixed(0)} of 255): open on a bright picture with a clear subject`);
    else if (s.luma < LUMA_ANY) rep.warnings.push(`scene ${s.n} is almost black (brightness ${s.luma.toFixed(0)} of 255): use a lighter grade, a lower "shade", or another picture`);
  }
  if (process.env.STORY_DEBUG) console.log("  brightness per scene: " + rep.scenes.map((s) => s.luma == null ? "-" : s.luma.toFixed(0)).join(" "));
  for (const w of rep.warnings) console.log("  WARNING: " + w);
  if (rep.errors.length) die(rep.errors.map((e) => "\n  ✗ " + e).join(""));

  // 2. Preview sheet: two frames per scene plus the moment after each overlay lands.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "story-"));
  const times = new Set();
  for (const s of rep.scenes) { const len = s.end - s.start; times.add(+(s.start + Math.min(0.9, len * 0.4)).toFixed(2)); times.add(+(s.end - Math.min(0.5, len * 0.15)).toFixed(2)); for (const o of s.overlays) times.add(+(parseFloat(o) + 0.6).toFixed(2)); }
  const list = [...times].filter((t) => t < meta.duration).sort((a, b) => a - b).filter((t, i, arr) => i === 0 || t - arr[i - 1] > 0.45);
  const items = [];
  for (const t of list) { await page.evaluate((x) => window.seekTo(x), t); const f = path.join(tmp, `p${String(Math.round(t * 100)).padStart(6, "0")}.jpg`); fs.writeFileSync(f, await page.screenshot({ type: "jpeg", quality: 80 })); const sc = rep.scenes.find((s) => t >= s.start && t < s.end); items.push([f, `${t.toFixed(1)}s`, `scene ${sc ? sc.n : "?"}`]); }
  fs.mkdirSync(out, { recursive: true });
  py(SHEET, JSON.stringify(items), path.join(out, "preview.jpg"), "8");
  await srv.close();
  console.log(`preview: ${path.join(out, "preview.jpg")}  (${items.length} frames)`);

  // 3. Layout check: no text overlapping or leaving the frame.
  const qa = await runReadcheck({ target: html, aspects: [aspect], samples: Math.max(40, Math.round(meta.duration * 1.5)), browserInstance: browser });
  if (!qa.passed) die("layout check failed:\n  " + qa.aspects[aspect].issues.slice(0, 12).join("\n  "));
  // Text inside its box, and no text on a picture card: sampled every 0.2 s over the whole video.
  const fit = await page.evaluate((dur) => {
    if (!window.STORY_FIT) return [];
    const seen = new Map();
    // a problem counts only if it is still there 0.35 s later (entry animations zoom and slide for up to 0.3 s)
    for (let t = 0.05; t < dur; t += 0.2) { const now = window.STORY_FIT(t); if (!now.length) continue; const later = new Set(window.STORY_FIT(Math.min(dur, t + 0.35))); for (const m of now) if (later.has(m) && !seen.has(m)) seen.set(m, t); }
    return [...seen].map(([m, t]) => `${t.toFixed(1)}s: ${m}`);
  }, meta.duration);
  if (fit.length) die("text does not fit:\n  " + fit.slice(0, 12).join("\n  ") + "\n  Shorten the text, use fewer rows on that scene, or move it to a plate.");
  console.log("layout check passed");
  if (checkOnly) { console.log(JSON.stringify({ ok: true, checked: true, duration: meta.duration, preview: path.join(out, "preview.jpg"), warnings: rep.warnings.length })); process.exit(0); }

  // 4. Audio: narration + music + sound effects, mastered to -14 LUFS.
  const events = path.join(out, "events.json");
  fs.writeFileSync(events, JSON.stringify(meta.events || []));
  const mix = path.join(out, "mix.wav");
  const au = json(path.join(proj, "story.json")).audio || {};
  const mixOut = execFileSync(PY, [path.join(HOME, "tools", "mix.py"), "--duration", String(meta.duration), "--bgm", meta.bgm || "docu_drone", "--bgm-gain", String(au.musicGain ?? 0.2), "--sfx-gain", String(au.sfxGain ?? 1),
    "--room-tone", String(au.roomTone ?? 1), "--voice-room", String(au.voiceRoom ?? 1), "--events", events, "--voice", path.join(out, "voice.wav"), "--out", mix], { cwd: path.join(HOME, "tools"), encoding: "utf8" });
  console.log("audio: " + mixOut.trim());

  // 5. Render.
  const mp4 = path.join(out, `${meta.id}-${aspect.replace(":", "x")}.mp4`);
  await renderExplainer({ target: html, aspect, fps: 30, duration: meta.duration, outMp4: mp4, audioPath: mix, browserInstance: browser });

  // 6. Inspect the finished file.
  const ff = (a, o = {}) => execFileSync(a[0], a.slice(1), { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...o });
  let lufs = "?", silences = 0;
  const log = spawnSync("ffmpeg", ["-nostats", "-i", mp4, "-af", "ebur128,silencedetect=n=-45dB:d=2", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 28 }).stderr || "";
  // facts about the file come from ffmpeg's own report (no separate ffprobe needed)
  const v = log.match(/Stream #0[^\n]*Video: (\w+)[^\n]*?, (\d{3,5})x(\d{3,5})[^\n]*?, ([\d.]+) fps/), d = log.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const secs = d ? (+d[1] * 3600 + +d[2] * 60 + +d[3]).toFixed(2) : "?";
  const spec = v ? `${v[1]},${v[2]},${v[3]},${v[4]}fps ${secs}s ${(fs.statSync(mp4).size / 1048576).toFixed(1)}MB` : "unreadable";
  const m = [...log.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(); if (m) lufs = m[1];
  silences = (log.match(/silence_start/g) || []).length;
  const rev = [];
  for (let i = 0; i < 16; i++) { const t = (0.5 + (meta.duration - 1.0) * i / 15).toFixed(2), f = path.join(tmp, `r${String(i).padStart(2, "0")}.jpg`); ff(["ffmpeg", "-y", "-loglevel", "error", "-ss", t, "-i", mp4, "-frames:v", "1", "-vf", "scale=540:-1", f]); rev.push([f, `${t}s`, ""]); }
  py(SHEET, JSON.stringify(rev), path.join(out, "review.jpg"), "8");
  ff(["ffmpeg", "-y", "-loglevel", "error", "-ss", String(meta.thumbnailAt ?? 1.5), "-i", mp4, "-frames:v", "1", path.join(out, "thumbnail.jpg")]);
  // credits for the description
  const cr = json(path.join(proj, "img", "credits.json")), story = json(path.join(proj, "story.json"));
  const used = [...new Set(story.scenes.map((s) => s.image).filter(Boolean))];
  // pictures the user supplied are listed only when the user gave a credit for them
  const line = (k) => cr[k].user_supplied ? (cr[k].author ? `- ${cr[k].title || k}: ${cr[k].author}${cr[k].source_url ? ", " + cr[k].source_url : ""}` : null)
    : `- ${cr[k].title || k}: ${cr[k].author || "unknown author"}, ${cr[k].license}${cr[k].source_url ? ", " + cr[k].source_url : ""}`;
  fs.writeFileSync(path.join(out, "credits.txt"), "Image credits\n" + used.map(line).filter(Boolean).join("\n") + "\n");
  fs.rmSync(tmp, { recursive: true, force: true });
  const problems = [];
  if (!/1080,1920|1920,1080/.test(spec)) problems.push("unexpected frame size");
  if (!/^h264,/.test(spec)) problems.push("video stream is not H.264 or could not be read");
  if (secs === "?" || Math.abs(secs - meta.duration) > 0.6) problems.push(`file length ${secs}s does not match the story length ${meta.duration}s`);
  if (!/Audio: aac/.test(log)) problems.push("no AAC audio track");
  if (lufs === "?" || Math.abs(parseFloat(lufs) + 14.5) > 1.6) problems.push(`loudness ${lufs} LUFS is off target`);
  if (silences) problems.push(`${silences} silent stretch(es) over 2 s`);
  console.log(JSON.stringify({ ok: problems.length === 0, problems, mp4, spec, lufs, duration: meta.duration, review: path.join(out, "review.jpg"), thumbnail: path.join(out, "thumbnail.jpg"), credits: path.join(out, "credits.txt") }, null, 1));
} finally {
  await browser.close();
}
