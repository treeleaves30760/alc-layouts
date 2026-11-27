#!/usr/bin/env node
// Applies each layout and screenshots the page under it.
//
//   npx -y -p playwright node scripts/shots.mjs --url 'http://127.0.0.1:8787/#k=…' \
//     [--alc alc] [--layouts retro98,sumi] [--out previews] [--extra shots-dir] [--session name]
//
// Needs a running hub with this repository installed (`alc remote web install .`)
// and at least one running session; `--alc` is the alc that hub runs, and the
// environment's ALC_CONFIG_DIR, if any, is passed through to it. Writes, per layout:
//   previews/<id>.jpg        1440×900, a session open, the layout's own mods in use
//   previews/<id>-list.jpg   1440×900, the session list
//   previews/<id>-phone.jpg  390×844, a session open (touch)
// Previews are JPEG so the whole repository stays well under the 8 MB alc
// downloads for `alc remote web install`.
// With --extra <dir> it also writes the list on a phone, Studio → Layouts at
// both widths, and each layout's windows open (`previewWindows` below), plus
// console.txt with every console error. Exits 1 if a page logged an error.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { demoUsage } from './demo-usage.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : fallback;
};
const url = opt('url');
if (!url) {
  console.error('--url <the page link with its #k= token> is required');
  process.exit(2);
}
const alc = opt('alc', 'alc');
const out = path.resolve(opt('out', path.join(root, 'previews')));
const extra = opt('extra') ? path.resolve(opt('extra')) : null;
const wanted = opt('session', '');
const all = fs.readdirSync(path.join(root, 'layouts')).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)).sort();
const layouts = opt('layouts') ? opt('layouts').split(',') : all;

// What each hero shot (previews/<id>.jpg) shows besides the open session: the
// layout's own mods in use. Runs after the session is attached.
const heroes = {
  retro98: async (page) => {
    await page.evaluate(() => window.alc.openWindow('bugsweeper/game'));
    await page.waitForSelector('.bsw-cell');
    const cells = page.locator('.bsw-cell');
    await cells.nth(40).click();
    const hidden = page.locator('.bsw-cell:not(.open)');
    if (await hidden.count()) await hidden.nth(Math.floor((await hidden.count()) / 3)).click({ button: 'right' });
    await page.locator('.r98-launch').click();
  },
  // The quest log open with a few quests on it, one just cleared.
  'pixel-quest': async (page) => {
    await page.evaluate(() => window.alc.openWindow('quest-log/log'));
    await page.waitForSelector('.ql-input');
    for (let i = 0; i < 20 && (await page.locator('.ql-drop').count()); i += 1) await page.locator('.ql-drop').first().click();
    // Three active and, on a fresh log, one cleared - the same picture on
    // every run, since cleared quests stay in the log.
    const fresh = !(await page.locator('.ql-list.cleared .ql-quest').count());
    const quests = ['Fix the flaky settings test', 'Write the release notes', 'Review the landing page'];
    for (const quest of fresh ? [...quests, 'Map the settings loader'] : quests) {
      await page.locator('.ql-input').fill(quest);
      await page.locator('.ql-input').press('Enter');
    }
    if (fresh) await page.locator('.ql-done').last().click();
    await page.waitForTimeout(900);
  },
  // One focus marked on the ensō.
  sumi: async (page) => {
    await page.locator('.enso-button').first().click();
  },
};

// Text no published picture may contain: a crash, or anything naming this
// machine or the person on it.
const forbidden = [/Traceback \(most recent call last\)/, /\/Users\//, /\/home\//, new RegExp(`\\b${os.userInfo().username}\\b`, 'i'), new RegExp(`\\b${os.hostname().split('.')[0]}\\b`, 'i')];

// Windows worth a picture of their own, per layout.
const previewWindows = {
  retro98: ['bugsweeper/game'],
  'pixel-quest': ['quest-log/log'],
};

fs.mkdirSync(out, { recursive: true });
if (extra) fs.mkdirSync(extra, { recursive: true });
const errors = [];

async function openPage(browser, width, id) {
  const phone = width < 700;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    deviceScaleFactor: phone ? 2 : 1,
    isMobile: phone,
    hasTouch: phone,
    colorScheme: 'light',
  });
  // Real usage numbers never reach a picture.
  await demoUsage(context);
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${id} ${width}: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`${id} ${width}: ${error.message}`));
  await page.goto(url);
  await page.waitForFunction((layout) => document.body.dataset.layout === layout && window.AlcShell && window.AlcShell.lastCards().length > 0, id, { timeout: 20000 });
  // Fonts, mod scripts and the first poll.
  await page.waitForTimeout(1500);
  return { context, page };
}

/* Parks the pointer, clears toasts, then refuses to save a picture whose page
 * text (DOM and terminal rows) holds anything in `forbidden`. */
async function save(page, file) {
  const viewport = page.viewportSize();
  await page.mouse.move(viewport.width - 2, Math.floor(viewport.height / 2)).catch(() => {});
  await page.evaluate(() => {
    const toast = document.getElementById('toast');
    if (toast) toast.hidden = true;
  });
  const text = await page.evaluate(() => document.body.innerText);
  const hit = forbidden.find((pattern) => pattern.test(text));
  if (hit) {
    errors.push(`${path.basename(file)}: page text matches ${hit} - not saved`);
    return;
  }
  await page.screenshot(file.endsWith('.jpg') ? { path: file, type: 'jpeg', quality: 82 } : { path: file });
}

async function attach(page) {
  await page.evaluate((name) => {
    const cards = window.AlcShell.lastCards().filter((card) => !card.exit);
    const card = cards.find((entry) => name && entry.name === name) || cards[0];
    window.AlcShell.attach(card);
  }, wanted);
  await page.waitForTimeout(2200);
}

const browser = await chromium.launch();
for (const id of layouts) {
  execFileSync(alc, ['remote', 'web', 'layout', 'apply', id, '--enable-mods'], { stdio: 'inherit' });
  for (const width of [1440, 390]) {
    const { context, page } = await openPage(browser, width, id);
    const shot = (name) => save(page, name);
    if (width === 1440) await shot(path.join(out, `${id}-list.jpg`));
    else if (extra) await shot(path.join(extra, `${id}-list-phone.png`));
    await attach(page);
    if (width === 1440 && heroes[id]) {
      await heroes[id](page);
      await page.waitForTimeout(600);
    }
    await shot(path.join(out, width === 1440 ? `${id}.jpg` : `${id}-phone.jpg`));
    if (width === 1440 && heroes[id]) {
      await page.keyboard.press('Escape');
      await page.evaluate((keys) => keys.forEach((key) => window.AlcShell.layout.closeWindow(key)), previewWindows[id] || []);
    }
    if (extra) {
      for (const key of previewWindows[id] || []) {
        await page.evaluate((win) => window.alc.openWindow(win), key);
        await page.waitForTimeout(800);
        await shot(path.join(extra, `${id}-${key.replace('/', '-')}-${width}.png`));
      }
      await page.evaluate((keys) => keys.forEach((key) => window.AlcShell.layout.closeWindow(key)), previewWindows[id] || []);
      await page.evaluate(() => window.AlcShell.showPane('studio'));
      await page.waitForTimeout(300);
      await page.locator('.studio-tab').first().click();
      await page.waitForTimeout(800);
      await shot(path.join(extra, `${id}-studio-${width}.png`));
    }
    await context.close();
  }
  console.log(`shot ${id}`);
}
await browser.close();
if (extra) fs.writeFileSync(path.join(extra, 'console.txt'), `${errors.join('\n')}\n`);
if (errors.length) {
  console.log(errors.join('\n'));
  process.exit(1);
}
