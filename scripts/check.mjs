#!/usr/bin/env node
// Structural checks for this repository. No dependencies: `node scripts/check.mjs`.
//
// - every JSON file parses, every id is an alc id, every file is under alc's caps
// - each layout's mods are in mods/ or are alc's official ones; its theme is in themes/
// - every rule in a <layout>-skin/mod.css is scoped under body[data-layout="<layout>"]
//   (and every @keyframes name starts with the layout id); every rule in any other
//   mod.css starts with that mod's own class prefix (or a body[data-layout] scope),
//   and its @keyframes names carry the prefix too
// - CSS loads nothing: url() is a #fragment or data: only, @font-face src is data:
// - mod.js reaches nothing but alc.api: no fetch, XHR, WebSocket, EventSource,
//   sendBeacon, import(), eval, Function(), new Image or .src = on an element
// - every mod has mod.json, a mod.js or mod.css, and a README.md; mod.js wraps itself
//   in alc.define('<its id>', …)
// - nothing names a trademark this repository must not lean on
// - gallery/index.html has a card for every layout (scripts/gallery.mjs --check)
// Exits 1 with one line per problem.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ID = /^[a-z0-9][a-z0-9_-]{0,47}$/;
const MAX_MOD_FILE = 256 * 1024;
const MAX_JSON = 64 * 1024;
const OFFICIAL = new Set([
  'ambient', 'clock', 'command-deck', 'crt', 'pomodoro', 'quick-prompts',
  'quota-meter', 'scratchpad', 'session-age', 'session-notes', 'session-overview',
]);
const BUILT_IN_THEMES = new Set(['system', 'light', 'dark', 'midnight', 'daylight', 'fjord', 'ember', 'paper']);
// Names of products, companies and games this repository is not affiliated
// with and must not borrow from.
const BANNED = /\b(windows ?(9[58]|xp|me)|win ?9\d|98\.css|microsoft|clippy|mine[ -]?sweeper|tron|lcars|star ?trek|tetris|pac-?man|nintendo|game ?boy|zelda|final fantasy|dragon quest|pok[eé]mon|tamagotchi|walkman|sony|apple|macintosh|ibm)\b/i;

const problems = [];
const problem = (where, what) => problems.push(`${where}: ${what}`);

function readJson(rel) {
  const file = path.join(root, rel);
  const size = fs.statSync(file).size;
  if (size > MAX_JSON) problem(rel, `${size} bytes, over alc's 64 KiB for JSON`);
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    problem(rel, `does not parse: ${error.message}`);
    return null;
  }
}

function list(dir, filter) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs.readdirSync(full).filter(filter || (() => true)).sort();
}

/* ------------------------------------------------------------------ css */

function stripComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/* Splits a stylesheet into top-level `{prelude, body}` blocks. */
function blocks(css) {
  const out = [];
  let depth = 0;
  let start = 0;
  let prelude = '';
  let quote = null;
  for (let i = 0; i < css.length; i += 1) {
    const c = css[i];
    if (quote) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") quote = c;
    else if (c === '{') {
      if (depth === 0) {
        prelude = css.slice(start, i).trim();
        start = i + 1;
      }
      depth += 1;
    } else if (c === '}') {
      depth -= 1;
      if (depth === 0) {
        out.push({ prelude, body: css.slice(start, i) });
        start = i + 1;
      }
    } else if (c === ';' && depth === 0) {
      // @import / @charset and stray declarations at the top level.
      const stray = css.slice(start, i).trim();
      if (stray) out.push({ prelude: stray, body: null });
      start = i + 1;
    }
  }
  return out;
}

function splitSelectors(prelude) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const c of prelude) {
    if (c === '(' || c === '[') depth += 1;
    if (c === ')' || c === ']') depth -= 1;
    if (c === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += c;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/* Nothing a stylesheet names may be fetched: a #fragment or data: only. */
function checkUrls(rel, css) {
  for (const match of css.matchAll(/url\(\s*(['"]?)([^'")]*)\1\s*\)/gi)) {
    const target = match[2].trim();
    if (!target.startsWith('#') && !/^data:/i.test(target)) problem(rel, `url(${target.slice(0, 60)}) loads from outside the file; use #fragment or data:`);
  }
  for (const { prelude, body } of blocks(css)) {
    if (/^@font-face\b/i.test(prelude) && body && !/\bsrc\s*:\s*url\(\s*['"]?data:/i.test(body)) problem(rel, '@font-face src must be a data: URL');
  }
}

/* A widget mod's CSS: every selector starts with the mod's own class prefix
 * (the one most of its rules use) or a body[data-layout] scope, and every
 * @keyframes name carries the prefix or the mod id. */
function checkModCss(rel, id) {
  const css = stripComments(fs.readFileSync(path.join(root, rel), 'utf8'));
  checkUrls(rel, css);
  const selectors = [];
  const frames = [];
  const visit = (text) => {
    for (const { prelude, body } of blocks(text)) {
      if (body === null) continue;
      if (/^@(media|supports|container|layer)\b/i.test(prelude)) visit(body);
      else if (/^@keyframes\b/i.test(prelude)) frames.push(prelude.replace(/^@keyframes\s+/i, '').trim());
      else if (!prelude.startsWith('@')) selectors.push(...splitSelectors(prelude));
    }
  };
  visit(css);
  const counts = new Map();
  for (const selector of selectors) {
    const base = (selector.match(/^\.([a-z0-9]+)/) || [])[1];
    if (base) counts.set(base, (counts.get(base) || 0) + 1);
  }
  const prefix = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!prefix) {
    if (selectors.length) problem(rel, 'no rule starts with a class of the mod\'s own');
    return;
  }
  const own = new RegExp(`^(\\.${prefix}(?![a-z0-9])|body\\[data-layout=)`);
  for (const selector of selectors) {
    if (!own.test(selector)) problem(rel, `rule not under .${prefix} (this mod's prefix) or a layout scope: ${selector.slice(0, 80)}`);
  }
  for (const name of frames) {
    if (!name.startsWith(prefix) && !name.startsWith(id)) problem(rel, `@keyframes ${name} should start with ${prefix} or ${id}`);
  }
}

function checkSkin(rel, layoutId) {
  const scope = `body[data-layout="${layoutId}"]`;
  const visit = (css) => {
    for (const { prelude, body } of blocks(css)) {
      if (body === null) {
        if (!/^@charset/i.test(prelude)) problem(rel, `top-level statement outside a rule: ${prelude.slice(0, 60)}`);
        continue;
      }
      if (/^@(media|supports|container|layer)\b/i.test(prelude)) {
        visit(body);
        continue;
      }
      if (/^@font-face\b/i.test(prelude)) continue;
      if (/^@keyframes\b/i.test(prelude)) {
        const name = prelude.replace(/^@keyframes\s+/i, '').trim();
        if (!name.startsWith(layoutId)) problem(rel, `@keyframes ${name} should start with ${layoutId}`);
        continue;
      }
      if (prelude.startsWith('@')) {
        problem(rel, `unexpected ${prelude.split(/\s/)[0]}`);
        continue;
      }
      for (const selector of splitSelectors(prelude)) {
        if (!selector.startsWith(scope)) problem(rel, `rule not under ${scope}: ${selector.slice(0, 80)}`);
      }
    }
  };
  const css = stripComments(fs.readFileSync(path.join(root, rel), 'utf8'));
  checkUrls(rel, css);
  visit(css);
}

/* ----------------------------------------------------------------- mods */

const mods = new Map();
for (const id of list('mods', (name) => fs.statSync(path.join(root, 'mods', name)).isDirectory())) {
  const where = `mods/${id}`;
  if (!ID.test(id)) problem(where, 'not an alc id ([a-z0-9_-], up to 48)');
  const files = list(where);
  for (const file of files) {
    if (!['mod.json', 'mod.js', 'mod.css', 'README.md'].includes(file)) problem(`${where}/${file}`, 'alc does not install this file');
    const size = fs.statSync(path.join(root, where, file)).size;
    if (size > MAX_MOD_FILE) problem(`${where}/${file}`, `${size} bytes, over alc's 256 KiB`);
  }
  if (!files.includes('mod.json')) problem(where, 'no mod.json');
  else {
    const manifest = readJson(`${where}/mod.json`);
    if (manifest && (!manifest.name || !manifest.description)) problem(`${where}/mod.json`, 'needs a name and a description');
  }
  if (!files.includes('mod.js') && !files.includes('mod.css')) problem(where, 'neither mod.js nor mod.css');
  if (!files.includes('README.md')) problem(where, 'no README.md');
  if (files.includes('mod.js')) {
    const js = fs.readFileSync(path.join(root, where, 'mod.js'), 'utf8');
    if (!js.includes(`alc.define('${id}'`)) problem(`${where}/mod.js`, `does not call alc.define('${id}', …)`);
    const reach = [...new Set([...js.matchAll(/\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(|EventSource\b|sendBeacon\b|\bimport\s*\(|\beval\s*\(|(?<![\w.$])Function\s*\(|new\s+Image\b|\.src\s*=(?!=)/g)].map((m) => m[0].replace(/\s+/g, ' ').trim()))];
    if (reach.length) problem(`${where}/mod.js`, `reaches the network or evaluates code (${reach.join(', ')}); use alc.api only`);
  }
  if (files.includes('mod.css') && !id.endsWith('-skin')) checkModCss(`${where}/mod.css`, id);
  mods.set(id, files);
}

/* --------------------------------------------------------------- themes */

const themes = new Set();
for (const file of list('themes', (name) => name.endsWith('.json'))) {
  const id = file.slice(0, -5);
  if (!ID.test(id)) problem(`themes/${file}`, 'not an alc id');
  const theme = readJson(`themes/${file}`);
  if (!theme) continue;
  if (!['light', 'dark'].includes(theme.mode)) problem(`themes/${file}`, 'mode is light or dark');
  for (const [key, value] of Object.entries(theme.tokens || {})) {
    if (!/^--[a-z0-9][a-z0-9_-]*$/i.test(key)) problem(`themes/${file}`, `token ${key} is not --<slug>`);
    if (!/^[A-Za-z0-9 #%.,()\-/+]{1,120}$/.test(String(value)) || /url\(/i.test(value)) problem(`themes/${file}`, `token ${key} holds what alc drops: ${value}`);
  }
  for (const [key, value] of Object.entries(theme.terminal || {})) {
    if (!/^[A-Za-z0-9 #%.,()\-/+]{1,120}$/.test(String(value))) problem(`themes/${file}`, `terminal ${key} holds what alc drops: ${value}`);
  }
  themes.add(id);
}

/* -------------------------------------------------------------- layouts */

const layouts = list('layouts', (name) => name.endsWith('.json')).map((file) => file.slice(0, -5));
for (const id of layouts) {
  const rel = `layouts/${id}.json`;
  if (!ID.test(id)) problem(rel, 'not an alc id');
  const layout = readJson(rel);
  if (!layout) continue;
  if (!layout.name) problem(rel, 'needs a name');
  if (!layout.description) problem(rel, 'needs a description');
  for (const mod of layout.mods || []) {
    if (!mods.has(mod) && !OFFICIAL.has(mod)) problem(rel, `names mod ${mod}, which is neither here nor official`);
  }
  if (!(layout.mods || []).includes(`${id}-skin`)) problem(rel, `does not name its skin, ${id}-skin`);
  if (layout.theme && !themes.has(layout.theme) && !BUILT_IN_THEMES.has(layout.theme)) problem(rel, `theme ${layout.theme} is not in themes/`);
  const skin = `mods/${id}-skin/mod.css`;
  if (fs.existsSync(path.join(root, skin))) checkSkin(skin, id);
  else problem(rel, `no ${skin}`);
  for (const shot of [`${id}.jpg`, `${id}-list.jpg`, `${id}-phone.jpg`]) {
    if (!fs.existsSync(path.join(root, 'previews', shot))) problem(rel, `no previews/${shot}`);
  }
  for (const slot of Object.values((layout.layout && layout.layout.slots) || {})) {
    for (const placement of slot) {
      const owner = String(placement.widget || '').split('/')[0];
      if (!(layout.mods || []).includes(owner)) problem(rel, `places ${placement.widget}, whose mod it does not name`);
    }
  }
}

/* ------------------------------------------------------------ trademarks */

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === 'previews') continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full);
    else if ((/\.(m?js|css|json|md)$/.test(name) || name === 'LICENSE') && name !== 'check.mjs') {
      const text = fs.readFileSync(full, 'utf8');
      const hit = text.match(BANNED);
      if (hit) problem(path.relative(root, full), `names "${hit[0]}"`);
    }
  }
}
walk(root);

/* ------------------------------------------------------------------ size */

// `alc remote web install` downloads the repository as one archive and stops
// at 8 MB, and a mod, theme or layout file over 256 KB is refused. Keep a margin under both.
const BUDGET = 6 * 1024 * 1024;
let total = 0;
function size(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git') continue;
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) size(full);
    else {
      total += stat.size;
      if (stat.size > 256 * 1024 && /^(mods|themes|layouts)\//.test(path.relative(root, full))) problem(path.relative(root, full), `is ${Math.round(stat.size / 1024)} KB; alc refuses a file over 256 KB`);
    }
  }
}
size(root);
if (total > BUDGET) problem('.', `the repository is ${(total / 1048576).toFixed(1)} MB; keep it under ${BUDGET / 1048576} MB (alc downloads at most 8 MB)`);
for (const name of fs.readdirSync(path.join(root, 'previews'))) {
  if (!name.endsWith('.jpg')) problem(`previews/${name}`, 'previews are .jpg');
}
try { execFileSync(process.execPath, [path.join(root, 'scripts', 'gallery.mjs'), '--check'], { stdio: 'pipe' }); }
catch { problem('gallery/index.html', 'cards are stale; run node scripts/gallery.mjs'); }

if (problems.length) {
  console.log(problems.join('\n'));
  console.log(`\n${problems.length} problem(s)`);
  process.exit(1);
}
console.log(`ok: ${layouts.length} layouts, ${mods.size} mods, ${themes.size} themes`);
