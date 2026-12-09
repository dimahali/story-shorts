// Shared environment for every command: finds the project's own Python, ffmpeg and browser,
// so nothing depends on what happens to be installed system-wide or on the operating system.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

export const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const VENDOR = path.join(HOME, "vendor", "explainer-video");
export const WIN = process.platform === "win32";
export const VENV_BIN = path.join(HOME, ".venv", WIN ? "Scripts" : "bin");
export const VENV_PY = path.join(VENV_BIN, WIN ? "python.exe" : "python");
const require = createRequire(import.meta.url);

export function findProject(arg) {
  if (!arg) return null;
  for (const p of [path.resolve(arg), path.join(HOME, "projects", arg)]) if (fs.existsSync(path.join(p, "story.json"))) return p;
  return null;
}

/** Returns { python, ffmpeg, chrome } (null when missing) and puts them on PATH / in env. */
export async function prepareEnv() {
  const found = { python: fs.existsSync(VENV_PY) ? VENV_PY : null, ffmpeg: null, chrome: null };
  const dirs = [VENV_BIN];
  try { const f = require("ffmpeg-static"); if (f && fs.existsSync(f)) { found.ffmpeg = f; dirs.push(path.dirname(f)); } } catch {}
  process.env.PATH = dirs.join(path.delimiter) + path.delimiter + (process.env.PATH || "");
  if (!found.ffmpeg) found.ffmpeg = onPath(WIN ? "ffmpeg.exe" : "ffmpeg");
  if (found.python) process.env.STORY_PYTHON = found.python;
  process.env.PYTHONUTF8 = "1";                 // Windows: read and print UTF-8 everywhere
  process.env.PYTHONIOENCODING = "utf-8";
  if (!(process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH))) {
    delete process.env.CHROME_PATH;
    try { const { chromium } = await import("playwright-core"); const p = chromium.executablePath(); if (p && fs.existsSync(p)) process.env.CHROME_PATH = p; } catch {}
  }
  found.chrome = process.env.CHROME_PATH || null;
  return found;
}

function onPath(name) {
  for (const d of (process.env.PATH || "").split(path.delimiter)) { const p = path.join(d, name); if (d && fs.existsSync(p)) return p; }
  return null;
}
