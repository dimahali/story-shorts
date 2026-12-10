#!/usr/bin/env node
// story-shorts: one command for every step, identical on Windows, macOS and Linux.
//   node story.mjs setup                         install everything this folder needs (run once)
//   node story.mjs doctor                        check the installation
//   node story.mjs new <name> [--title "..."] [--script file.txt] [--language en|hi|ur] [--voice NAME] [--from <project>]
//   node story.mjs narrate <name>                record the voice and time every word
//   node story.mjs images search <name> "query" ["query 2" ...]
//   node story.mjs images pick <name> "query" <number> <key> --real | --stand-in ["LABEL"]
//   node story.mjs images add <name> <key> --file F --license "..." --author "..." --source-url "..."   (+ --real | --stand-in)
//   node story.mjs images supplied <name> <file-or-folder> [...] [--crop x0,y0,x1,y1] [--key K]   pictures the user gave: used as given
//   node story.mjs images mark <name> <key> --real | --stand-in ["LABEL"]
//   node story.mjs images list <name>
//   node story.mjs check <name>                  validate timings and layout, write out/preview.jpg
//   node story.mjs build <name>                  everything in check, then render the MP4
//   node story.mjs smoke                         end-to-end self-test with the bundled example (no network needed)
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { HOME, VENV_PY, WIN, findProject, prepareEnv } from "./tools/env.mjs";

if (Number(process.versions.node.split(".")[0]) < 18) { console.error("story-shorts needs Node.js 18 or newer (this is " + process.versions.node + "). Install it from https://nodejs.org"); process.exit(1); }
const START = process.cwd();
const [cmd, ...rest] = process.argv.slice(2);
// file arguments are given relative to where the user stands, while the tools run from the repository folder
for (let i = 0; i < rest.length - 1; i++) if (rest[i] === "--script" || rest[i] === "--file") rest[i + 1] = path.resolve(START, rest[i + 1]);
// images supplied <name> <file-or-folder> ...: the paths are positional
if (cmd === "images" && rest[0] === "supplied") for (let i = 2; i < rest.length && !rest[i].startsWith("--"); i++) rest[i] = path.resolve(START, rest[i]);
const run = (bin, args, opts = {}) => spawnSync(bin, args, { stdio: "inherit", cwd: HOME, ...opts });
const quiet = (bin, args) => spawnSync(bin, args, { encoding: "utf8", cwd: HOME });
const fail = (m) => { console.error("\n✗ " + m); process.exit(1); };
const TOOLS = { new: "new_project.py", narrate: "narrate.py", images: "find_images.py" };

function systemPython() {
  for (const [bin, pre] of WIN ? [["py", ["-3"]], ["python", []], ["python3", []]] : [["python3", []], ["python", []]]) {
    const r = quiet(bin, [...pre, "-c", "import sys; print('%d.%d' % sys.version_info[:2])"]);
    if (r.status === 0) { const [a, b] = r.stdout.trim().split(".").map(Number); if (a === 3 && b >= 9) return { bin, pre, version: r.stdout.trim() }; }
  }
  return null;
}

async function doctor(verbose = true) {
  const env = await prepareEnv(); const rows = [];
  const add = (name, ok, detail, fix) => rows.push({ name, ok, detail, fix });
  const major = Number(process.versions.node.split(".")[0]);
  add("Node.js 18+", major >= 18, process.versions.node, "Install Node.js 18 or newer from https://nodejs.org");
  let pyOk = false, pyDetail = "not installed";
  if (env.python) { const r = quiet(env.python, ["-c", "import edge_tts, numpy, scipy, PIL, sys; print(sys.version.split()[0])"]); pyOk = r.status === 0; pyDetail = pyOk ? r.stdout.trim() : (r.stderr.trim().split("\n").pop() || "packages missing"); }
  add("Python environment (.venv)", pyOk, pyDetail, "Run: node story.mjs setup");
  for (const k of ["ffmpeg"]) { const ok = !!env[k] && quiet(env[k], ["-version"]).status === 0; add(k, ok, ok ? path.relative(HOME, env[k]) : "missing", "Run: node story.mjs setup"); }
  let chromeOk = false, chromeDetail = "missing";
  try {
    const { launchHeadlessBrowser } = await import("./vendor/explainer-video/core/render/browser.mjs");
    const b = await launchHeadlessBrowser(); chromeDetail = b.version(); await b.close(); chromeOk = true;
  } catch (e) { chromeDetail = String(e.message || e).split("\n")[0].slice(0, 90); }
  add("Headless browser", chromeOk, chromeDetail, "Run: node story.mjs setup");
  const fonts = fs.existsSync(path.join(HOME, "engine/fonts/barlow-condensed-latin-800-normal.woff2"));
  add("Bundled typeface", fonts, fonts ? "Barlow Condensed" : "missing", "Re-download the repository: engine/fonts is part of it");
  if (verbose) for (const r of rows) console.log(`${r.ok ? "✓" : "✗"} ${r.name.padEnd(28)} ${r.detail}${r.ok ? "" : "\n    → " + r.fix}`);
  return rows.every((r) => r.ok);
}

async function setup() {
  console.log("1/4 Node packages");
  // Prefer IPv4: some networks advertise IPv6 that does not work, and Node then times out while browsers are fine.
  const net = { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --dns-result-order=ipv4first`.trim() };
  if (run(WIN ? "npm.cmd" : "npm", ["install", "--no-audit", "--no-fund"], { shell: WIN, env: net }).status !== 0) fail("npm install failed. Check the internet connection and run this command again.");
  const ffInstall = path.join(HOME, "node_modules", "ffmpeg-static", "install.js");      // newer npm versions may skip package install scripts
  if (!(await prepareEnv()).ffmpeg && fs.existsSync(ffInstall)) run(process.execPath, [ffInstall], { cwd: path.dirname(ffInstall) });
  console.log("2/4 Python environment");
  if (!fs.existsSync(VENV_PY)) {
    const py = systemPython();
    if (!py) fail("Python 3.9 or newer was not found. Install it from https://www.python.org/downloads/ (on Windows tick \"Add python.exe to PATH\"), then run this command again.");
    if (run(py.bin, [...py.pre, "-m", "venv", ".venv"]).status !== 0) fail("Could not create .venv. On Debian/Ubuntu run: sudo apt install python3-venv");
  }
  if (run(VENV_PY, ["-m", "pip", "install", "--quiet", "--disable-pip-version-check", "-r", "requirements.txt"]).status !== 0) fail("pip install failed. Check the internet connection and run this command again.");
  console.log("3/4 Headless browser (about 150 MB, once)");
  if (run(process.execPath, [path.join("node_modules", "playwright-core", "cli.js"), "install", "chromium"], { env: net }).status !== 0) fail("Browser download failed. Run this command again.");
  console.log("4/4 Checking");
  if (!(await doctor())) fail("Setup finished with problems; see the lines marked ✗ above. On Linux a missing browser library is fixed with:\n    npx playwright-core install-deps chromium");
  console.log("\nReady. Try:  node story.mjs smoke");
}

async function smoke() {
  await prepareEnv();
  const proj = path.join(HOME, "projects", "pompeii-casts"), out = path.join(proj, "out");
  if (!fs.existsSync(path.join(proj, "cues.json"))) fail("The example project is missing: projects/pompeii-casts");
  fs.mkdirSync(out, { recursive: true });
  const voice = path.join(out, "voice.wav"), silent = !fs.existsSync(voice);
  if (silent) {                                                           // no network needed: a silent track of the right length
    const dur = JSON.parse(fs.readFileSync(path.join(proj, "cues.json"), "utf8")).duration;
    if (run("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", String(dur), path.join(out, "voice.wav")]).status !== 0) fail("ffmpeg could not write the test audio");
  }
  const r = run(process.execPath, [path.join("tools", "build.mjs"), "pompeii-casts", ...rest]);
  if (silent) fs.rmSync(voice, { force: true });                          // so a later real build cannot pick up the silent track
  if (r.status !== 0) fail("Smoke test failed.");
  if (silent) console.log("\nNote: this test video has music and effects but no voice. For the voice: node story.mjs narrate pompeii-casts, then node story.mjs build pompeii-casts");
  console.log("\n✓ Smoke test passed: " + path.join(out, "pompeii-casts-9x16.mp4"));
}

if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
  console.log(fs.readFileSync(new URL(import.meta.url), "utf8").split("\n").slice(1, 13).map((l) => l.replace(/^\/\/ ?/, "")).join("\n"));
} else if (cmd === "setup") await setup();
else if (cmd === "doctor") process.exit((await doctor()) ? 0 : 1);
else if (cmd === "smoke") await smoke();
else if (cmd === "check" || cmd === "build") {
  await prepareEnv();
  const t0 = Date.now();
  const { spawn } = await import("node:child_process");
  const proj = findProject(rest[0]); let log = "";
  const child = spawn(process.execPath, [path.join("tools", "build.mjs"), ...rest, ...(cmd === "check" ? ["--check"] : [])], { cwd: HOME, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => { log += d; process.stdout.write(d); });
  child.stderr.on("data", (d) => { log += d; process.stderr.write(d); });
  const code = await new Promise((res) => child.on("close", (c) => res(c ?? 1)));
  const secs = Math.round((Date.now() - t0) / 1000);
  if (proj) { fs.mkdirSync(path.join(proj, "out"), { recursive: true }); fs.writeFileSync(path.join(proj, "out", cmd + ".log"), log + `\nexit ${code} after ${secs} s\n`); }
  console.log(`(${cmd} took ${secs} s${proj ? "; log: " + path.join(proj, "out", cmd + ".log") : ""})`);
  process.exit(code);
} else if (TOOLS[cmd]) {
  const env = await prepareEnv();
  if (!env.python) fail("Not set up yet. Run: node story.mjs setup");
  process.exit(run(env.python, [path.join("tools", TOOLS[cmd]), ...rest]).status ?? 1);
} else fail(`Unknown command "${cmd}". Run: node story.mjs help`);
